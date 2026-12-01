import type { PayloadDe } from "@energyhub/contratos";
import type { Email } from "./portas/enviador-de-email.js";

export type Alerta = PayloadDe<"AlertaGerado">;

const FUSO = "America/Sao_Paulo";
const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const hora = new Intl.DateTimeFormat("pt-BR", {
	timeZone: FUSO,
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});
const diaMes = new Intl.DateTimeFormat("pt-BR", {
	timeZone: FUSO,
	day: "2-digit",
	month: "2-digit",
});

/** Monta assunto e texto do e-mail conforme o tipo do alerta (W para POTENCIA, kWh para CONSUMO_DIARIO). */
export function montarConteudo(alerta: Alerta): Pick<Email, "assunto" | "texto"> {
	switch (alerta.tipo) {
		case "POTENCIA": {
			const quando = new Date(alerta.geradoEm);
			return {
				assunto: `EnergyHub: potência acima do limite (${alerta.medidorId})`,
				texto:
					`Potência acima do limite: às ${hora.format(quando)} de ${diaMes.format(quando)}, ` +
					`o medidor ${alerta.medidorId} registrou ${numero.format(alerta.potenciaW)} W, ` +
					`acima do limite de ${numero.format(alerta.limiteW)} W.`,
			};
		}
		case "CONSUMO_DIARIO": {
			const [, mes, dia] = alerta.dia.split("-");
			return {
				assunto: `EnergyHub: consumo do dia acima do limite (${alerta.medidorId})`,
				texto:
					`Consumo do dia acima do limite: em ${dia}/${mes}, ` +
					`o medidor ${alerta.medidorId} chegou a ${numero.format(alerta.consumoKwh)} kWh, ` +
					`acima do limite de ${numero.format(alerta.limiteKwh)} kWh.`,
			};
		}
	}
}
