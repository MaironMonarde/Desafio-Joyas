const express = require("express");
const pool = require("./db");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Middleware reporte
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] Consulta realizada a: ${req.method} ${req.url}`);
  next();
});

const prepararHATEOAS = (joyas) => {
  const results = joyas.map((joya) => ({
    name: joya.nombre,
    href: `/joyas/joya/${joya.id}`,
  }));

  const totalJoyas = joyas.length;
  const stockTotal = joyas.reduce((total, joya) => total + joya.stock, 0);

  return {
    totalJoyas,
    stockTotal,
    results,
  };
};

app.get("/joyas", async (req, res) => {
  try {
    const { limits = 10, page = 1, order_by = "id_ASC" } = req.query;

    const [campo, direccion] = order_by.split("_");

    const camposPermitidos = ["id", "nombre", "categoria", "metal", "precio", "stock"];
    const direccionesPermitidas = ["ASC", "DESC"];

    if (!camposPermitidos.includes(campo) || !direccionesPermitidas.includes(direccion)) {
      return res.status(400).json({ error: "Parámetro order_by inválido" });
    }

    const offset = (page - 1) * limits;

    const query = `
      SELECT * FROM inventario
      ORDER BY ${campo} ${direccion}
      LIMIT $1 OFFSET $2
    `;

    const { rows } = await pool.query(query, [limits, offset]);
    const hateoas = prepararHATEOAS(rows);

    res.json(hateoas);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener las joyas" });
  }
});

app.get("/joyas/filtros", async (req, res) => {
  try {
    const { precio_min, precio_max, categoria, metal } = req.query;

    let filtros = [];
    let values = [];

    if (precio_min) {
      values.push(precio_min);
      filtros.push(`precio >= $${values.length}`);
    }

    if (precio_max) {
      values.push(precio_max);
      filtros.push(`precio <= $${values.length}`);
    }

    if (categoria) {
      values.push(categoria);
      filtros.push(`categoria = $${values.length}`);
    }

    if (metal) {
      values.push(metal);
      filtros.push(`metal = $${values.length}`);
    }

    let query = "SELECT * FROM inventario";

    if (filtros.length > 0) {
      query += ` WHERE ${filtros.join(" AND ")}`;
    }

    const { rows } = await pool.query(query, values);

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al filtrar las joyas" });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});