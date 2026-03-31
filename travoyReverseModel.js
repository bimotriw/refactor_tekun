const fs = require("fs");
const mysql = require("mysql2/promise");

// config DB
const dbConfig = {
  host: "172.16.40.16",
  user: "tavsir",
  port: 14045, 
  password: "jmt02022!#",
  database: "travoydb",
};

async function getQuery() {
  console.log("Query Model Tarif");

  const conn = await mysql.createConnection(dbConfig);

  try {
    const [rows] = await conn.execute(`
      SELECT * FROM tbl_model_tarif_duplicate
      WHERE id_ruas_asal != 0
        AND LENGTH(model_astu_id) > 4
      ORDER BY model_astu_nama
    `);

    console.log("Total rows:", rows.length);

    const values = [];

    for (const row of rows) {
      const model = row.model_astu_id.slice(1, -1).split(",");
      const modelNama = row.model_astu_nama.slice(1, -1).split(",");

      // 🔥 reverse langsung (tanpa loop manual)
      const reversedModel = model.reverse();
      const reversedNama = modelNama.reverse();

      const model_reverse = `[${reversedModel.join(",")}]`;
      const model_reverse_nama = `[${reversedNama.join(",")}]`;

      const ruas_last = reversedModel[0];

      values.push([ruas_last, model_reverse, model_reverse_nama]);
    }

    // 🔥 BULK INSERT (super cepat)
    const insertSql = `
      INSERT INTO tbl_model_tarif_duplicate (
        id_ruas_asal,
        model_astu_id,
        model_astu_nama
      ) VALUES ?
      ON DUPLICATE KEY UPDATE
        model_astu_id = VALUES(model_astu_id),
        model_astu_nama = VALUES(model_astu_nama)
    `;

    if (values.length > 0) {
      const [result] = await conn.query(insertSql, [values]);
      console.log("Total affected:", result.affectedRows);
    }

    console.log("Selesai semua 🚀");
  } catch (err) {
    console.error(err);
  } finally {
    await conn.end();
  }
}

getQuery();