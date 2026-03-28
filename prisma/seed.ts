import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

function createDb() {
  const connectionString = process.env.DATABASE_URL!;
  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool as unknown as ConstructorParameters<typeof PrismaPg>[0]);
  return new PrismaClient({ adapter });
}

const db = createDb();

async function main() {
  const org = await db.organization.findFirst();
  if (!org) {
    console.log("Nenhuma organização no banco; seed de catálogo ignorado.");
    return;
  }

  const vaccines = [
    { name: "Vacina Antirrábica", code: "ANTIRRAB", sortOrder: 1 },
    { name: "V8 Canina", code: "V8", sortOrder: 2 },
    { name: "V3/V4 Felina", code: "V3V4", sortOrder: 3 },
  ];

  const procedures = [
    { name: "Vermífugo", code: "VERM", sortOrder: 1 },
    { name: "Microchip", code: "MICRO", sortOrder: 2 },
  ];

  const testes = [
    { name: "Leishmaniose", code: "LEISH", sortOrder: 1 },
    { name: "FIV", code: "FIV", sortOrder: 2 },
    { name: "FeLV", code: "FELV", sortOrder: 3 },
  ];

  const vCount = await db.vaccineCatalogItem.count({ where: { orgId: org.id } });
  if (vCount === 0) {
    await db.vaccineCatalogItem.createMany({
      data: vaccines.map((v) => ({ ...v, orgId: org.id })),
    });
    console.log(`Catálogo de vacinas: ${vaccines.length} itens para org ${org.slug}.`);
  }

  const pCount = await db.procedureCatalogItem.count({ where: { orgId: org.id } });
  if (pCount === 0) {
    await db.procedureCatalogItem.createMany({
      data: procedures.map((p) => ({ ...p, orgId: org.id })),
    });
    console.log(`Catálogo de procedimentos: ${procedures.length} itens para org ${org.slug}.`);
  }

  const tCount = await db.rapidTestCatalogItem.count({ where: { orgId: org.id } });
  if (tCount === 0) {
    await db.rapidTestCatalogItem.createMany({
      data: testes.map((t) => ({ ...t, orgId: org.id })),
    });
    console.log(`Catálogo de testes rápidos: ${testes.length} itens para org ${org.slug}.`);
  }
}

main()
  .then(async () => {
    await db.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });