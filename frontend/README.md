# Frontend — Laboratorio AWS (ECS/Fargate · ECR · RDS)

Aplicación de **inventario de productos**: formulario para registrar (INSERT) y listado para consultar (SELECT).
HTML + CSS + JavaScript servidos por **Nginx**, que además actúa como **proxy** hacia el backend privado.

## ¿Por qué Nginx hace de proxy?

El laboratorio **no usa Load Balancer** y el backend vive en una **subred privada**. El navegador del usuario
no puede llegar a una IP privada, así que:

```
Navegador ──► Frontend (Nginx, subred pública, IP pública)
                 │  /api/*  (proxy interno en la VPC)
                 ▼
              Backend/API (subred privada) ──► Amazon RDS (subredes de datos)
```

El JavaScript solo llama rutas relativas `/api/...`; Nginx las reenvía a `BACKEND_URL`.
La URL del backend **no está fija en el código**: se pasa por variable de entorno en la Task Definition.

## Estructura

```
frontend/
├── Dockerfile
├── nginx/default.conf.template   # proxy /api -> ${BACKEND_URL}
└── public/
    ├── index.html
    ├── styles.css
    └── app.js
```

## Variables de entorno

| Variable       | Ejemplo                               | Descripción |
|----------------|---------------------------------------|-------------|
| `BACKEND_URL`  | `http://backend.lab.local:3000`       | URL del backend privado, **sin barra final**. |
| `DNS_RESOLVER` | `169.254.169.253`                     | DNS de la VPC (valor por defecto; no cambiar en AWS). |

**Recomendado para `BACKEND_URL`:** activar *Service Discovery* (Cloud Map) o *Service Connect* en el servicio
ECS del backend, así tiene un nombre DNS estable (ej. `backend.lab.local`). Alternativa rápida: la IP privada
de la tarea del backend (cambia si la tarea se reinicia).

## Contrato de la API que debe cumplir el backend

| Método | Ruta              | Cuerpo / Respuesta |
|--------|-------------------|--------------------|
| GET    | `/api/health`     | `200` con cualquier JSON, ej. `{"status":"ok"}` |
| GET    | `/api/productos`  | `200` → arreglo `[{ id, nombre, categoria, precio, stock, creado_en }]` |
| POST   | `/api/productos`  | Cuerpo `{ nombre, categoria, precio, stock }` → `201` con el registro creado (incluye `id`) |

En caso de error, responder JSON `{ "error": "mensaje" }` con código 4xx/5xx.

### Tabla sugerida en RDS (PostgreSQL)

```sql
CREATE TABLE productos (
  id         SERIAL PRIMARY KEY,
  nombre     VARCHAR(100)   NOT NULL,
  categoria  VARCHAR(50)    NOT NULL,
  precio     NUMERIC(10,2)  NOT NULL CHECK (precio >= 0),
  stock      INTEGER        NOT NULL CHECK (stock >= 0),
  creado_en  TIMESTAMP      NOT NULL DEFAULT NOW()
);
```

(4 campos de negocio + llave primaria; cumple el mínimo de 3.) Para MySQL: `id INT AUTO_INCREMENT PRIMARY KEY`
y `creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP`.

## Probar en local

```bash
docker build -t lab-frontend .
docker run -p 8080:80 -e BACKEND_URL=http://host.docker.internal:3000 -e DNS_RESOLVER=127.0.0.11 lab-frontend
# abrir http://localhost:8080
```

(`127.0.0.11` es el DNS interno de Docker; en AWS se usa el valor por defecto.)

## Subir a Amazon ECR

```bash
REGION=us-east-1
CUENTA=<ID_DE_CUENTA>
aws ecr create-repository --repository-name lab-frontend --region $REGION
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $CUENTA.dkr.ecr.$REGION.amazonaws.com
docker build --platform linux/amd64 -t lab-frontend .
docker tag lab-frontend:latest $CUENTA.dkr.ecr.$REGION.amazonaws.com/lab-frontend:latest
docker push $CUENTA.dkr.ecr.$REGION.amazonaws.com/lab-frontend:latest
```

> `--platform linux/amd64` es importante si alguien construye desde una Mac con chip M1/M2/M3; si no, la tarea
> de Fargate falla con `exec format error`.

## Desplegar en ECS/Fargate (servicio del frontend)

- **Task Definition:** Fargate, 0.25 vCPU / 0.5 GB, contenedor puerto **80**, variable `BACKEND_URL`,
  logs a CloudWatch (`awslogs`).
- **Servicio:** subred **pública**, *Auto-assign public IP* = **ENABLED**.
- **Security Group del frontend (sg-frontend):** entrada TCP 80 desde `0.0.0.0/0`.
- **Security Group del backend (sg-backend):** entrada en el puerto del API **solo desde sg-frontend**.
- **Security Group de RDS (sg-rds):** entrada 5432 (o 3306) **solo desde sg-backend**.
- Abrir en el navegador `http://<IP_PUBLICA_DE_LA_TAREA>`.

## Demostración para la entrega

1. Abrir la app → indicador “API conectada” en verde.
2. Registrar un producto → aparece resaltado en la tabla (INSERT + SELECT del mismo registro).
3. Detener la tarea del backend/frontend en ECS, esperar a que el servicio levante una nueva, recargar →
   el registro sigue ahí (persistencia en RDS).
4. Mostrar los logs en CloudWatch.
