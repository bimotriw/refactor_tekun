const fs = require("fs");
const mysql = require("mysql2/promise");
const pLimit = require("p-limit").default;

// config DB
const dbConfig = {
  host: "172.16.40.16",
  user: "tavsir",
  port: 14045, 
  password: "jmt02022!#",
  database: "travoydb",
};

const limit = pLimit(10); // max 10 concurrent

const DIFF_SET = new Set([
  "3","4","6","9","13","14","16","25","26","27","31","34","35","37","39","40",
  "42","43","44","54","111","131","132","191","302","306","307","310","312",
  "321","322","326","328","329","330","332","333","334","335","133"
]);

async function getQuery() {
  const conn = await mysql.createConnection(dbConfig);

  try {
    console.log("🚀 Query Model Tarif");

    const [models] = await conn.execute(`
      SELECT * FROM tbl_model_tarif_duplicate
      WHERE id_ruas_asal != 'x' AND flag = 0
    `);

    const [masterTarif] = await conn.execute(`
      SELECT * FROM tbl_master_tarif
    `);

    const [ruasTarif] = await conn.execute(`
      SELECT * FROM tbl_ruas_tarif
    `);

    const masterMap = new Map();
    masterTarif.forEach(r => {
      masterMap.set(r.id_ruas, r);
    });

    const ruasMap = new Map();
    ruasTarif.forEach(r => {
      ruasMap.set(r.id_ruas, r);
    });

    const tarifCache = new Map();

    const getTarif = async (id_ruas, asal, tujuan, gol) => {
      const key = `${id_ruas}-${asal}-${tujuan}-${gol}`;
      if (tarifCache.has(key)) return tarifCache.get(key);

      const [res] = await conn.execute(
        `SELECT GetTarifExit(?,?,?,?) as tarif`,
        [id_ruas, tujuan, asal, gol]
      );

      const val = res[0]?.tarif || 0;
      tarifCache.set(key, val);
      return val;
    };

    await Promise.all(models.map(row =>
      limit(async () => {

        let model = row.model_astu_id.slice(1, -1).split(",");

        let tarif = ["[", "[", "[", "[", "["];
        let total = [0, 0, 0, 0, 0];

        for (let j = 0; j < model.length; j++) {
          let id_ruas = model[j];

          let data = masterMap.get(id_ruas);
          if (!data) continue;

          let { gol1, gol2, gol3, gol4, gol5, jenis_gerbang } = data;

          // diff awal
          if (j === 0 && DIFF_SET.has(id_ruas)) {
            gol1 = gol2 = gol3 = gol4 = gol5 = 0;
          }

          // gerbang logic
          else if (jenis_gerbang !== 0) {
            const ruas = ruasMap.get(id_ruas);
            if (ruas) {
              const { id_asal_gerbang, id_tujuan_gerbang } = ruas;

              const results = await Promise.all([
                getTarif(id_ruas, id_asal_gerbang, id_tujuan_gerbang, 1),
                getTarif(id_ruas, id_asal_gerbang, id_tujuan_gerbang, 2),
                getTarif(id_ruas, id_asal_gerbang, id_tujuan_gerbang, 3),
                getTarif(id_ruas, id_asal_gerbang, id_tujuan_gerbang, 4),
                getTarif(id_ruas, id_asal_gerbang, id_tujuan_gerbang, 5),
              ]);

              [gol1, gol2, gol3, gol4, gol5] = results;
            }
          }

          let g = [gol1, gol2, gol3, gol4, gol5];

          // single ruas
          if (model.length === 1) {
            if (DIFF_SET.has(id_ruas)) g = [0,0,0,0,0];
            for (let k = 0; k < 5; k++) {
              tarif[k] = `[${g[k]}]`;
              total[k] += g[k];
            }
            break;
          }

          if (j === 0) {
            for (let k = 0; k < 5; k++) tarif[k] += g[k] + ",";
          } else if (j === model.length - 1) {
            if (DIFF_SET.has(id_ruas) || jenis_gerbang === 3 || id_ruas === "14") {
              g = [0,0,0,0,0];
            }
            for (let k = 0; k < 5; k++) tarif[k] += g[k] + "]";
          } else {
            for (let k = 0; k < 5; k++) tarif[k] += g[k] + ",";
          }

          for (let k = 0; k < 5; k++) total[k] += g[k];
        }

        await conn.execute(
          `UPDATE tbl_model_tarif_duplicate SET 
            flag = 1,
            model_astu_tarif = ?, total_tarif = ?,
            model_astu_tarif_2 = ?, total_tarif_2 = ?,
            model_astu_tarif_3 = ?, total_tarif_3 = ?,
            model_astu_tarif_4 = ?, total_tarif_4 = ?,
            model_astu_tarif_5 = ?, total_tarif_5 = ?
          WHERE id_model = ?`,
          [
            tarif[0], total[0],
            tarif[1], total[1],
            tarif[2], total[2],
            tarif[3], total[3],
            tarif[4], total[4],
            row.id_model
          ]
        );

        console.log(`✅ ${row.id_model}`);
      })
    ));

    console.log("🎉 Selesai semua");

  } catch (err) {
    console.error(err);
  } finally {
    await conn.end();
  }
}

getQuery();