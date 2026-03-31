const fs = require("fs");
const mysql = require("mysql2/promise");

const dbConfig = {
  host: "172.16.40.16",
  user: "tavsir",
  port: 14045, 
  password: "jmt02022!#",
  database: "travoydb",
};

async function getQuery() {
  console.log("Query Model Tarif (FULL SQL)");

  const connection = await mysql.createConnection(dbConfig);

  try {
    // 🔥 penting kalau data panjang
    await connection.execute(`
      SET SESSION group_concat_max_len = 1000000
    `);

    const sql = `
      UPDATE tbl_model_tarif_duplicate t
      JOIN (
        SELECT 
          a.id_model,
          CASE 
            WHEN COUNT(*) = 0 THEN '[[0],[0]]'
            ELSE CONCAT(
              '[[0],',
              GROUP_CONCAT(r.model_longlat ORDER BY a.seq SEPARATOR ','),
              ',[0]]'
            )
          END AS final_longlat
        FROM (
          -- 🔹 generate pasangan (A,B)
          SELECT 
            t.id_model,

            TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(t.model_astu_nama, ',', n.n), ',', -1)) AS val1,
            TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(t.model_astu_nama, ',', n.n + 1), ',', -1)) AS val2,

            n.n AS seq

          FROM tbl_model_tarif_duplicate t

          JOIN (
            -- 🔹 numbers generator (1..10, bisa diperbesar)
            SELECT 1 n UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5
            UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9 UNION SELECT 10
          ) n
            ON n.n < (
              LENGTH(t.model_astu_nama) - LENGTH(REPLACE(t.model_astu_nama, ',', ''))
            )

          WHERE t.flag = 1
        ) a

        LEFT JOIN tbl_ref_longlat r
          ON r.model_astu_nama = CONCAT('[', a.val1, ',', a.val2, ']')

        GROUP BY a.id_model
      ) x ON t.id_model = x.id_model

      SET 
        t.model_longlat = x.final_longlat,
        t.flag = 2;
    `;

    console.log("Executing FULL SQL...");

    const [result] = await connection.execute(sql);

    console.log("Sukses update:", result.affectedRows, "rows");
    console.log("Selesai semua 🚀");
  } catch (err) {
    console.error(err);
  } finally {
    await connection.end();
  }
}

// run
getQuery();