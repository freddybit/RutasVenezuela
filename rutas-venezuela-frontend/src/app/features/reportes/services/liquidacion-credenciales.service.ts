import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { FiltrosLiquidacion, ReporteLiquidacion } from '../models/liquidacion-credenciales.model';

@Injectable({ providedIn: 'root' })
export class LiquidacionCredencialesService {
  private readonly http = inject(HttpClient);

  consultar(filtros: FiltrosLiquidacion) {
    let params = new HttpParams();
    for (const [campo, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== '') params = params.set(campo, String(valor));
    }
    return this.http.get<ReporteLiquidacion>(
      `${environment.apiUrl}/reportes/liquidacion-credenciales`,
      {
        params,
      },
    );
  }
}
