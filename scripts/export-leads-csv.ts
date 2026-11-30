import { writeFileSync } from "node:fs";

import { leadsToCsv } from "../src/io/csv";
import { loadLeads } from "../src/io/load";

const leads = loadLeads("data/leads.json");
writeFileSync("data/leads.csv", leadsToCsv(leads));
console.log(`wrote data/leads.csv (${leads.length} leads)`);
