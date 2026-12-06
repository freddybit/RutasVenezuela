import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { FiltrosMonitoreo, ReporteMonitoreo } from '../models/monitoreo-infraestructura.model';

@Injectable({ providedIn: 'root' })
export class MonitoreoInfraestructuraService {
  private readonly http = inject(HttpClient);

  consultar(filtros: FiltrosMonitoreo) {
    let params = new HttpParams();
    for (const [campo, valor] of Object.entries(filtros)) {
      if (valor != null && valor !== '') params = params.set(campo, String(valor));
    }
    return this.http.get<ReporteMonitoreo>(
      `${environment.apiUrl}/reportes/monitoreo-infraestructura`,
      { params },
    );
  }
}
