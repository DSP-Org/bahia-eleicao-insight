import { describe, expect, it } from "vitest";
import { RELATORIOS } from "@/lib/relatorios/definicoes";
import { montarBase } from "@/lib/relatorios/base";
import type { Meta, MunData, Municipio } from "@/lib/eleicoes";
import type { ValorMun } from "@/lib/relatorios/blocos";
import { tabelasDe } from "@/lib/relatorios/definicoes";
import meta from "../../public/data/meta.json";
import municipios from "../../public/data/municipios.json";
import p1 from "../../public/data/mun-presidente.json";
import p2 from "../../public/data/mun-presidente-2t.json";
import gov from "../../public/data/mun-governador.json";
import sen from "../../public/data/mun-senador.json";
import dfed from "../../public/data/mun-deputado-federal.json";
import dest from "../../public/data/mun-deputado-estadual.json";

const base = montarBase(meta as unknown as Meta, municipios as Municipio[], {
  presidente: p1 as MunData, "presidente-2t": p2 as MunData,
  governador: gov as MunData, senador: sen as MunData,
  "deputado-federal": dfed as MunData, "deputado-estadual": dest as MunData,
});
function cidades(st: Record<string, string>) {
  const rel = RELATORIOS.find((r) => r.id === "dossie2");
  if (!rel) throw new Error("Dossiê 2 ausente");
  const tabela = rel.gerar(base, st).find((b) => b.tipo === "tabela");
  if (!tabela || tabela.tipo !== "tabela") throw new Error("Tabela ausente");
  return tabela.linhas.map((r) => (r[0] as ValorMun).tse).sort();
}

describe("Territórios no Dossiê 2", () => {
  it("inclui somente os territórios marcados e remove o desmarcado", () => {
    expect(cidades({ escopos: "ti:Velho Chico|ti:Itaparica" })).toEqual(municipios.filter((m) => ["Velho Chico", "Itaparica"].includes(m.ti)).map((m) => m.tse).sort());
    expect(cidades({ escopos: "ti:Itaparica" })).toEqual(municipios.filter((m) => m.ti === "Itaparica").map((m) => m.tse).sort());
  });
  it("mantém municípios adicionais sem duplicar cidades do território", () => {
    const dentro = municipios.find((m) => m.ti === "Velho Chico");
    const fora = municipios.find((m) => m.ti === "Itaparica");
    if (!dentro || !fora) throw new Error("Municípios ausentes");
    expect(cidades({ escopos: "ti:Velho Chico", muns: `${dentro.tse},${fora.tse}` })).toEqual([...municipios.filter((m) => m.ti === "Velho Chico").map((m) => m.tse), fora.tse].sort());
  });
  it("preserva links antigos de território e Bahia sem escolhas", () => {
    expect(cidades({ escopo: "ti:Bacia do Jacuípe" })).toEqual(municipios.filter((m) => m.ti === "Bacia do Jacuípe").map((m) => m.tse).sort());
    expect(cidades({})).toHaveLength(417);
  });
});

describe("Dossiê por território", () => {
  const rel = RELATORIOS.find((r) => r.id === "dossie-territorios");
  const afonso = base.cargos["deputado-federal"].cargo.candidatos.find((c) => c.n === "1301");
  if (!rel || !afonso) throw new Error("Relatório ou candidato ausente");
  it("reproduz os totais e a liderança do Velho Chico do PDF de referência", () => {
    const tabelas = tabelasDe(rel.gerar(base, { cand: afonso.id, escopos: "ti:Velho Chico" }));
    const resumo = tabelas[0]?.linhas[0];
    expect(resumo).toEqual(["Velho Chico", 16, 16, 13179, 100, 3, 3]);
    const ibotirama = tabelas[1]?.linhas.find((r) => (r[0] as ValorMun).nome.toLowerCase() === "ibotirama");
    expect(ibotirama?.[1]).toBe(4739);
    expect(ibotirama?.[3]).toBe(1);
    expect(ibotirama?.[6]).toBe(0);
  });
  it("inclui todas as 417 cidades em 27 territórios sem duplicar e com subtotais consistentes", () => {
    const tabelas = tabelasDe(rel.gerar(base, { cand: afonso.id }));
    expect(tabelas).toHaveLength(28);
    const cidades = tabelas.slice(1).flatMap((t) => t.linhas);
    expect(cidades).toHaveLength(417);
    expect(new Set(cidades.map((r) => (r[0] as ValorMun).tse)).size).toBe(417);
    expect(cidades.reduce((s, r) => s + Number(r[1]), 0)).toBe(138163);
    expect(tabelas[0]?.linhas.reduce((s, r) => s + Number(r[3]), 0)).toBe(138163);
  });
  it("restringe os grupos aos territórios selecionados e mantém cidades sem voto", () => {
    const tabelas = tabelasDe(rel.gerar(base, { cand: afonso.id, escopos: "ti:Velho Chico|ti:Itaparica" }));
    expect(tabelas[0]?.linhas.map((r) => r[0]).sort()).toEqual(["Itaparica", "Velho Chico"]);
    expect(tabelas.slice(1).flatMap((t) => t.linhas).map((r) => (r[0] as ValorMun).tse).sort()).toEqual(municipios.filter((m) => ["Velho Chico", "Itaparica"].includes(m.ti)).map((m) => m.tse).sort());
  });
});