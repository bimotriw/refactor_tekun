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
  console.log("Query Astu Cluster");

  const connection = await mysql.createConnection(dbConfig);

  try {
    const sql = `
      INSERT INTO vtbl_astu_cluster_duplicate (
        id_ruas_asal,
        nama_ruas_asal,
        id_gerbang_asal,
        nama_gerbang_asal,
        id_ruas_tujuan,
        nama_ruas_tujuan,
        id_gerbang_tujuan,
        nama_gerbang_tujuan,
        cluster
      )
      SELECT 
        a.id_ruas,
        a.nama_ruas,
        a.id_gerbang,
        a.nama_gerbang,
        b.id_ruas,
        b.nama_ruas,
        b.id_gerbang,
        b.nama_gerbang,
        a.cluster
      FROM tbl_master_tarif a
      JOIN tbl_master_tarif b
        ON (
          (a.cluster = b.cluster AND a.cluster != 0)
          OR (a.cluster = b.cluster AND a.id_ruas = b.id_ruas AND a.cluster = 0)
        )
      WHERE a.tipe_gerbang IN ('1','3')
        AND b.tipe_gerbang IN ('2','3')
      ON DUPLICATE KEY UPDATE
        id_ruas_asal = VALUES(id_ruas_asal),
        nama_ruas_asal = VALUES(nama_ruas_asal),
        id_gerbang_asal = VALUES(id_gerbang_asal),
        nama_gerbang_asal = VALUES(nama_gerbang_asal),
        id_ruas_tujuan = VALUES(id_ruas_tujuan),
        nama_ruas_tujuan = VALUES(nama_ruas_tujuan),
        id_gerbang_tujuan = VALUES(id_gerbang_tujuan),
        nama_gerbang_tujuan = VALUES(nama_gerbang_tujuan),
        cluster = VALUES(cluster);
    `;

    console.log("Executing bulk insert...");

    const [result] = await connection.execute(sql);

    console.log("Selesai!");
    console.log("Affected rows:", result.affectedRows);

  } catch (err) {
    console.error(err);
  } finally {
    await connection.end();
  }
}

// run
getQuery();