import os
import time
from flask import Flask, request, jsonify
import psycopg2
from psycopg2.extras import RealDictCursor

app = Flask(__name__)


def conectar_db():
    return psycopg2.connect(
        host=os.environ.get("DB_HOST"),
        port=os.environ.get("DB_PORT", "5432"),
        dbname=os.environ.get("DB_NAME"),
        user=os.environ.get("DB_USER"),
        password=os.environ.get("DB_PASSWORD")
    )


def inicializar_db():
    intentos = 10

    for intento in range(intentos):
        try:
            conexion = conectar_db()
            cursor = conexion.cursor()

            cursor.execute("""
                CREATE TABLE IF NOT EXISTS productos (
                    id SERIAL PRIMARY KEY,
                    nombre VARCHAR(100) NOT NULL,
                    categoria VARCHAR(50) NOT NULL,
                    precio NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
                    stock INTEGER NOT NULL CHECK (stock >= 0),
                    creado_en TIMESTAMP NOT NULL DEFAULT NOW()
                );
            """)

            conexion.commit()
            cursor.close()
            conexion.close()

            print("Base de datos inicializada correctamente.")
            return

        except Exception as e:
            print(
                f"Base de datos todavía no disponible "
                f"(intento {intento + 1}/{intentos}): {e}"
            )
            time.sleep(3)

    raise Exception("No fue posible conectar con PostgreSQL.")


@app.route("/api/health", methods=["GET"])
def health():
    try:
        conexion = conectar_db()
        cursor = conexion.cursor()
        cursor.execute("SELECT 1;")
        cursor.close()
        conexion.close()

        return jsonify({
            "status": "ok",
            "database": "connected"
        }), 200

    except Exception as e:
        return jsonify({
            "status": "error",
            "error": str(e)
        }), 500


@app.route("/api/productos", methods=["GET"])
def listar_productos():
    try:
        conexion = conectar_db()

        cursor = conexion.cursor(
            cursor_factory=RealDictCursor
        )

        cursor.execute("""
            SELECT
                id,
                nombre,
                categoria,
                precio,
                stock,
                creado_en
            FROM productos
            ORDER BY id ASC;
        """)

        productos = cursor.fetchall()

        cursor.close()
        conexion.close()

        for producto in productos:
            producto["precio"] = float(producto["precio"])

            if producto["creado_en"]:
                producto["creado_en"] = producto["creado_en"].isoformat()

        return jsonify(productos), 200

    except Exception as e:
        return jsonify({
            "error": str(e)
        }), 500


@app.route("/api/productos", methods=["POST"])
def crear_producto():
    try:
        datos = request.get_json()

        if not datos:
            return jsonify({
                "error": "Debe enviar datos JSON."
            }), 400

        nombre = datos.get("nombre")
        categoria = datos.get("categoria")
        precio = datos.get("precio")
        stock = datos.get("stock")

        if not nombre:
            return jsonify({
                "error": "El nombre es obligatorio."
            }), 400

        if not categoria:
            return jsonify({
                "error": "La categoría es obligatoria."
            }), 400

        if precio is None or float(precio) < 0:
            return jsonify({
                "error": "El precio debe ser mayor o igual a 0."
            }), 400

        if stock is None or int(stock) < 0:
            return jsonify({
                "error": "El stock debe ser mayor o igual a 0."
            }), 400

        conexion = conectar_db()

        cursor = conexion.cursor(
            cursor_factory=RealDictCursor
        )

        cursor.execute("""
            INSERT INTO productos (
                nombre,
                categoria,
                precio,
                stock
            )
            VALUES (%s, %s, %s, %s)
            RETURNING
                id,
                nombre,
                categoria,
                precio,
                stock,
                creado_en;
        """, (
            nombre,
            categoria,
            precio,
            stock
        ))

        producto = cursor.fetchone()

        conexion.commit()

        cursor.close()
        conexion.close()

        producto["precio"] = float(producto["precio"])
        producto["creado_en"] = producto["creado_en"].isoformat()

        return jsonify(producto), 201

    except Exception as e:
        return jsonify({
            "error": str(e)
        }), 500


if __name__ == "__main__":
    inicializar_db()

    app.run(
        host="0.0.0.0",
        port=3000,
        debug=False
    )