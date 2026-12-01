import type { Relogio } from "../../aplicacao/portas/relogio.js";

export class RelogioDoSistema implements Relogio {
	private readonly formatadorDia: Intl.DateTimeFormat;

	constructor(fusoHorario: string) {
		this.formatadorDia = new Intl.DateTimeFormat("en-CA", {
			timeZone: fusoHorario,
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
		});
	}

	agora(): Date {
		return new Date();
	}

	diaDe(data: Date): string {
		return this.formatadorDia.format(data);
	}
}
