# Laboratorio AWS: Docker → ECR → ECS/Fargate → RDS

## 1. Descripción del proyecto

Este proyecto corresponde al laboratorio práctico de Arquitectura Cloud en AWS.

El objetivo consiste en construir y desplegar una aplicación contenerizada que tenga:

- Un frontend público.
- Un backend/API privado.
- Una base de datos relacional en Amazon RDS.
- Dos imágenes Docker independientes.
- Despliegue de los contenedores mediante Amazon ECS y AWS Fargate.
- Comunicación segura entre frontend, backend y base de datos.
- Persistencia de datos fuera de los contenedores.
- Registro de logs mediante Amazon CloudWatch.

La arquitectura implementada es:

```text
Internet
   │
   ▼
Frontend
Amazon ECS / AWS Fargate
Subred pública
   │
   ▼
Backend / API
Amazon ECS / AWS Fargate
Subred privada
   │
   ▼
Amazon RDS
PostgreSQL
Subredes privadas
```

El laboratorio se realizó sin Application Load Balancer.

---

## 2. Aplicación desarrollada

Para demostrar la arquitectura se creó una aplicación sencilla de registro y consulta de productos.

Cada producto contiene:

- ID
- Nombre
- Categoría
- Precio
- Stock
- Fecha de creación

La aplicación permite:

- Registrar productos.
- Consultar los productos existentes.
- Buscar productos.
- Verificar si la API está disponible.

---

## 3. Tecnologías utilizadas

### Frontend

Se utilizó:

- HTML
- CSS
- JavaScript
- Nginx

El frontend se ejecuta dentro de un contenedor Docker.

Nginx sirve los archivos estáticos y también funciona como proxy entre el navegador y el backend.

### Backend

Se utilizó:

- Python
- Flask
- psycopg2

El backend también se ejecuta dentro de un contenedor Docker independiente.

El backend se encarga de:

- Recibir las solicitudes del frontend.
- Validar los datos.
- Insertar productos en PostgreSQL.
- Consultar productos almacenados.
- Verificar la conexión con la base de datos.

### Base de datos

Se utilizó PostgreSQL.

Durante las pruebas locales, PostgreSQL se ejecutó temporalmente mediante Docker.

En AWS, la base de datos final se desplegó utilizando Amazon RDS for PostgreSQL.

La base de datos final **no se ejecuta dentro de Docker**.

---

## 4. Endpoints de la API

### Verificar estado

```http
GET /api/health
```

Permite comprobar que el backend funciona y tiene conexión con la base de datos.

### Consultar productos

```http
GET /api/productos
```

Devuelve todos los productos almacenados en PostgreSQL.

### Registrar producto

```http
POST /api/productos
```

Ejemplo:

```json
{
  "nombre": "Impresora Ricoh M C2000",
  "categoria": "Oficina",
  "precio": 850,
  "stock": 3
}
```

El backend realiza el `INSERT` correspondiente en PostgreSQL.

---

## 5. Estructura del proyecto

```text
laboratorio-aws/
│
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   ├── Dockerfile
│   ├── nginx/
│   │   └── default.conf.template
│   │
│   ├── public/
│   │   ├── index.html
│   │   ├── styles.css
│   │   └── app.js
│   │
│   └── pruebas/
│       └── mock-api.js
│
├── docker-compose.yml
├── backend-task.json
├── frontend-task.json
├── backend-service.json
├── frontend-service.json
├── cloudmap-backend.json
├── ecs-trust.json
├── secret-policy.json
├── .gitignore
└── README.md
```

---

## 6. Pruebas locales

Antes de desplegar la aplicación en AWS se comprobó completamente en una computadora local.

La arquitectura local utilizada fue:

```text
Navegador
   │
   ▼
Frontend Nginx
Docker
   │
   ▼
Backend Flask
Docker
   │
   ▼
PostgreSQL
Docker
```

Para levantar el entorno local se utilizó:

```bash
docker compose up --build
```

El frontend local quedó disponible en:

```text
http://localhost:8080
```

Se comprobaron:

- Conexión frontend → backend.
- Conexión backend → PostgreSQL.
- Registro de productos.
- Consulta de productos.
- Persistencia después de reiniciar frontend y backend.

PostgreSQL en Docker se utilizó solamente para pruebas locales.

---

## 7. Imágenes Docker

El laboratorio utiliza dos imágenes Docker independientes.

### Frontend

```text
lab-frontend
```

Contiene:

- Nginx
- HTML
- CSS
- JavaScript

### Backend

```text
lab-backend
```

Contiene:

- Python
- Flask
- Dependencias necesarias para PostgreSQL

---

## 8. Amazon ECR

Las dos imágenes fueron publicadas en Amazon Elastic Container Registry (ECR).

Repositorios utilizados:

```text
lab-frontend
lab-backend
```

Flujo:

```text
Código
   │
   ▼
Docker Build
   │
   ▼
Imagen Docker
   │
   ▼
Amazon ECR
   │
   ▼
Amazon ECS / Fargate
```

ECR funciona como el repositorio privado desde donde AWS Fargate obtiene las imágenes.

---

## 9. Amazon VPC

Se creó una VPC propia para separar correctamente los componentes.

Rango utilizado:

```text
10.0.0.0/16
```

Se crearon cuatro subredes:

- `10.0.1.0/24` → frontend público y NAT Gateway.
- `10.0.2.0/24` → backend privado.
- `10.0.3.0/24` → RDS privada A.
- `10.0.4.0/24` → RDS privada B.

Las dos subredes de datos se encuentran en diferentes Availability Zones.

---

## 10. Internet Gateway

Se creó un Internet Gateway:

```text
lab-igw
```

Permite que la subred pública tenga comunicación con Internet.

La tabla de rutas pública contiene:

```text
0.0.0.0/0 → Internet Gateway
```

---

## 11. NAT Gateway

Se creó un NAT Gateway:

```text
lab-nat
```

El NAT Gateway se encuentra en la subred pública.

Su función es permitir que el backend, aunque esté dentro de una subred privada, pueda iniciar conexiones hacia servicios externos de AWS, por ejemplo:

- Amazon ECR.
- AWS Secrets Manager.
- Amazon CloudWatch.

Flujo:

```text
Backend privado
     │
     ▼
NAT Gateway
     │
     ▼
Internet Gateway
     │
     ▼
Servicios AWS
```

El NAT Gateway no convierte al backend en un servicio público.

---

## 12. Security Groups

Se crearon tres grupos de seguridad.

### Frontend

```text
lab-sg-frontend
```

Permite:

```text
TCP 80
Source: 0.0.0.0/0
```

### Backend

```text
lab-sg-backend
```

Permite:

```text
TCP 3000
Source: lab-sg-frontend
```

### RDS

```text
lab-sg-rds
```

Permite:

```text
TCP 5432
Source: lab-sg-backend
```

La arquitectura de seguridad queda:

```text
Internet
   │
   │ Puerto 80
   ▼
Frontend
   │
   │ Puerto 3000
   ▼
Backend
   │
   │ Puerto 5432
   ▼
Amazon RDS
```

---

## 13. Amazon RDS

Se creó una instancia de Amazon RDS for PostgreSQL.

Base de datos:

```text
laboratorio
```

La base de datos está desplegada dentro de subredes privadas y no es públicamente accesible.

La tabla utilizada es:

```sql
CREATE TABLE productos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    categoria VARCHAR(50) NOT NULL,
    precio NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
    stock INTEGER NOT NULL CHECK (stock >= 0),
    creado_en TIMESTAMP NOT NULL DEFAULT NOW()
);
```

---

## 14. Variables de entorno

Los datos de conexión no se encuentran escritos directamente dentro de `app.py`.

El backend utiliza:

```text
DB_HOST
DB_PORT
DB_NAME
DB_USER
DB_PASSWORD
```

---

## 15. AWS Secrets Manager

La contraseña de PostgreSQL se almacenó utilizando AWS Secrets Manager.

El backend recibe la contraseña durante el inicio de la tarea de ECS.

La contraseña **no está almacenada en**:

- GitHub.
- Dockerfile.
- `app.py`.
- Frontend.
- Archivos públicos.

---

## 16. Amazon ECS

Se creó un cluster:

```text
lab-aws-cluster
```

Dentro del cluster existen dos servicios:

```text
lab-frontend-service
lab-backend-service
```

Cada servicio mantiene una tarea deseada (`Desired tasks: 1`).

Si una tarea falla o se detiene, ECS crea automáticamente otra tarea para mantener la cantidad deseada.

---

## 17. AWS Fargate

Los dos contenedores se ejecutan utilizando AWS Fargate.

Esto permite ejecutar contenedores sin crear ni administrar servidores EC2.

Configuración utilizada:

```text
Frontend:
0.25 vCPU
512 MB RAM

Backend:
0.25 vCPU
512 MB RAM
```

Cada tarea utiliza el modo de red:

```text
awsvpc
```

---

## 18. Backend privado

El backend se ejecuta en la subred privada de aplicación:

```text
10.0.2.0/24
```

y no tiene IPv4 pública.

Por lo tanto:

```text
Internet ✖ → Backend
Frontend ✔ → Backend
```

---

## 19. Frontend público

El frontend se ejecuta dentro de la subred pública.

La tarea Fargate recibe una IPv4 pública.

Los usuarios acceden mediante:

```text
http://IP-PUBLICA
```

La IP puede cambiar si la tarea frontend es reemplazada porque no se utilizó un Application Load Balancer en este laboratorio.

---

## 20. AWS Cloud Map

Debido a que las IP privadas de las tareas Fargate pueden cambiar cuando una tarea se reemplaza, no se utilizó una IP fija para localizar al backend.

Se configuró AWS Cloud Map.

Namespace:

```text
lab.local
```

Servicio:

```text
backend
```

El frontend puede localizar al backend mediante:

```text
backend.lab.local
```

Por lo tanto, Nginx utiliza:

```text
http://backend.lab.local:3000
```

---

## 21. Nginx como proxy

El navegador del usuario no se comunica directamente con el backend privado.

El flujo es:

```text
Navegador
   │
   ▼
Frontend / Nginx
   │
   │ /api/*
   ▼
backend.lab.local:3000
   │
   ▼
Backend Flask
```

---

## 22. Amazon CloudWatch

Los logs de los dos contenedores se envían a Amazon CloudWatch.

Grupos utilizados:

```text
/ecs/lab-frontend
/ecs/lab-backend
```

Esto permite comprobar:

- Inicio del contenedor.
- Conexión con PostgreSQL.
- Solicitudes HTTP.
- Errores.
- INSERT.
- SELECT.

Ejemplo:

```text
POST /api/productos HTTP/1.1 201
GET /api/productos HTTP/1.1 200
```

---

## 23. Prueba de INSERT

Desde el frontend se registró:

```text
Nombre: Impresora Ricoh M C2000
Categoría: Oficina
Precio: 850
Stock: 3
```

Flujo:

```text
Usuario
   │
   ▼
Frontend
   │
   │ POST /api/productos
   ▼
Backend
   │
   │ INSERT
   ▼
Amazon RDS PostgreSQL
```

---

## 24. Prueba de SELECT

Después del INSERT, el frontend realizó:

```text
GET /api/productos
```

El mismo producto registrado apareció en el listado.

---

## 25. Prueba de persistencia

Para comprobar que los datos no dependían del contenedor backend:

1. Se registró la Impresora Ricoh.
2. Se comprobó que estaba almacenada.
3. Se detuvo manualmente la tarea backend.
4. ECS detectó que faltaba una tarea.
5. ECS creó automáticamente una nueva tarea backend.
6. Se volvió a consultar la aplicación.
7. La Impresora Ricoh continuó apareciendo.

Esto demuestra que los datos permanecen almacenados en Amazon RDS aunque el contenedor backend sea reemplazado.

---

## 26. Flujo completo de una solicitud

```text
Usuario
   │
   ▼
Frontend ECS/Fargate
   │
   ▼
Nginx
   │
   ▼
backend.lab.local
   │
   ▼
Backend ECS/Fargate
   │
   ▼
Amazon RDS PostgreSQL
```

---

## 27. Arquitectura final

```text
                         INTERNET
                            │
                            │ HTTP :80
                            ▼
                ┌──────────────────────┐
                │      FRONTEND        │
                │ ECS + AWS Fargate    │
                │ Nginx                │
                │ Subred pública       │
                │ IP pública           │
                └──────────┬───────────┘
                           │
                           │ :3000
                           │ backend.lab.local
                           ▼
                ┌──────────────────────┐
                │       BACKEND        │
                │ ECS + AWS Fargate    │
                │ Python + Flask       │
                │ Subred privada       │
                │ Sin IP pública       │
                └──────────┬───────────┘
                           │
                           │ PostgreSQL :5432
                           ▼
                ┌──────────────────────┐
                │      AMAZON RDS      │
                │ PostgreSQL           │
                │ Subredes privadas    │
                │ No público           │
                └──────────────────────┘
```

Servicios adicionales:

```text
Amazon ECR
    → almacena imágenes Docker

AWS Secrets Manager
    → almacena contraseña de RDS

AWS Cloud Map
    → permite resolver backend.lab.local

Amazon CloudWatch
    → almacena logs

NAT Gateway
    → salida del backend privado

Security Groups
    → controlan la comunicación
```

---

## 28. Servicios AWS utilizados

| Servicio | Función |
|---|---|
| Amazon ECR | Almacenar las imágenes Docker |
| Amazon ECS | Administrar los servicios y tareas |
| AWS Fargate | Ejecutar los contenedores |
| Amazon RDS | Base de datos PostgreSQL |
| Amazon VPC | Red privada del proyecto |
| Internet Gateway | Acceso a Internet de la subred pública |
| NAT Gateway | Salida de Internet para el backend privado |
| Security Groups | Controlar el tráfico permitido |
| AWS Secrets Manager | Guardar la contraseña de RDS |
| AWS Cloud Map | DNS interno para localizar el backend |
| Amazon CloudWatch | Logs de frontend y backend |

---

## 29. Requisitos completados

- [x] Frontend contenerizado.
- [x] Backend contenerizado.
- [x] Dos imágenes Docker independientes.
- [x] Repositorios privados en Amazon ECR.
- [x] VPC personalizada.
- [x] Subred pública.
- [x] Subred privada de aplicación.
- [x] Subredes privadas para RDS.
- [x] Security Groups.
- [x] Frontend en ECS/Fargate.
- [x] Backend en ECS/Fargate.
- [x] PostgreSQL en Amazon RDS.
- [x] Variables de entorno.
- [x] Contraseña mediante Secrets Manager.
- [x] Service Discovery mediante Cloud Map.
- [x] CloudWatch Logs.
- [x] INSERT.
- [x] SELECT.
- [x] Persistencia de datos.
- [x] Backend privado.
- [x] Frontend público.
- [x] Arquitectura sin Application Load Balancer.

---

## 30. Cómo ejecutarlo localmente

### Requisitos

- Docker Desktop.
- Docker Compose.

Desde la raíz del proyecto:

```bash
docker compose up --build
```

Luego abrir:

```text
http://localhost:8080
```

Para detener:

```bash
docker compose down
```

No utilizar:

```bash
docker compose down -v
```

si se desean conservar los datos de PostgreSQL local.

---

## 31. Seguridad

Este repositorio **no debe contener**:

- AWS Access Key.
- AWS Secret Access Key.
- Contraseña de RDS.
- Credenciales almacenadas en Secrets Manager.
- Archivos `.pem`.
- Archivos `.env` con secretos.

Las credenciales nunca deben almacenarse en GitHub.

---

## 32. Costos

Algunos servicios utilizados pueden generar costos mientras se encuentren activos.

Especialmente:

- NAT Gateway.
- Amazon RDS.
- AWS Fargate.
- Direcciones IPv4 públicas.

Al finalizar el laboratorio se deben detener o eliminar los recursos que ya no sean necesarios para evitar consumo innecesario de créditos.

---

## 33. Resumen para exposición

> Primero desarrollamos una aplicación de productos con frontend y backend separados. Cada componente fue empaquetado en una imagen Docker diferente. Las imágenes se publicaron en Amazon ECR y posteriormente se ejecutaron en Amazon ECS mediante AWS Fargate.
>
> El frontend está ubicado en una subred pública porque debe ser accesible desde Internet. El backend está en una subred privada y solamente permite conexiones provenientes del frontend.
>
> El backend se conecta a una base de datos PostgreSQL administrada mediante Amazon RDS, también ubicada en subredes privadas.
>
> Los Security Groups controlan la comunicación entre los componentes. La contraseña de la base de datos se almacena en AWS Secrets Manager, los logs se envían a CloudWatch y AWS Cloud Map permite que el frontend encuentre al backend mediante el nombre `backend.lab.local`.
>
> Finalmente se realizaron pruebas de INSERT y SELECT y se reinició el contenedor backend para demostrar que los datos permanecen almacenados en RDS.

---

## 34. Resultado final

La aplicación fue desplegada exitosamente en AWS y se comprobó el siguiente flujo:

```text
Internet
   ↓
Frontend ECS/Fargate
   ↓
Backend ECS/Fargate
   ↓
Amazon RDS PostgreSQL
```

El frontend es público, mientras que el backend y la base de datos permanecen privados.

La solución permite registrar y consultar productos y mantiene la información incluso después de reemplazar los contenedores.
