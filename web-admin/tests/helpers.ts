import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseGenealogy } from "@/services/abcz/abcz.service";
import type { GenealogyQuery } from "@/lib/genealogy/genealogy-provider";
export const fixture = readFileSync(resolve("tests/fixtures/genealogy.xml"), "utf8");
export const rgdQuery: Extract<GenealogyQuery, { mode: "rgd" }> = { mode: "rgd", rgd: "C001", race: "NE", bloodGrade: "PO", sex: "M" };
export const sample = () => parseGenealogy(fixture, "PesquisarAnimalRGD_GEN", rgdQuery)[0];
