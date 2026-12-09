import "./integration-env";
import { expect, it } from "vitest";
import { ABCZGenealogyService, getABCZConfig } from "@/services/abcz/abcz.service";
const enabled = process.env.ABCZ_RUN_LIVE_TEST === "true";

it.skipIf(!enabled)("consulta SOAP real autorizada (opt-in)", async () => {
  const env = process.env;
  const query = env.ABCZ_TEST_SERIE_ALFA ? { mode: "sui", serieAlfa: env.ABCZ_TEST_SERIE_ALFA, rgn: env.ABCZ_TEST_RGN } :
    { mode: "rgd", rgd: env.ABCZ_TEST_RGD, race: env.ABCZ_TEST_RACE, bloodGrade: env.ABCZ_TEST_BLOOD_GRADE, sex: env.ABCZ_TEST_SEX };
  const records = await new ABCZGenealogyService(getABCZConfig()).search(query, "authorized-live-test", true);
  expect(records.length, "O animal de teste autorizado deve ser encontrado").toBeGreaterThan(0);
  expect(records[0].source).toBe("ABCZ");
}, 35000);
