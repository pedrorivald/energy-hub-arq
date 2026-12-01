import type { Relogio } from "../../aplicacao/portas/relogio.js";

/** Implementa a porta Relogio com o relógio da máquina e o fuso de ALERTAS_FUSO_HORARIO. */
export class RelogioDoSistema implements Relogio {
	private readonly formatoDoDia: Intl.DateTimeFormat;

	constructor(fusoHorario: string) {
		// en-CA formata a data como AAAA-MM-DD.
		this.formatoDoDia = new Intl.DateTimeFormat("en-CA", {
			timeZone: fusoHorario,
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
		});
	}

	agora(): Date {
		return new Date();
	}

	diaDe(instante: Date): string {
		return this.formatoDoDia.format(instante);
	}
}
