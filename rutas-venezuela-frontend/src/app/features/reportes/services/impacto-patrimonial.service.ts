import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { FiltrosImpacto, ImpactoPatrimonial } from '../models/impacto-patrimonial.model';

@Injectable({ providedIn: 'root' })
export class ImpactoPatrimonialService {
  private readonly http = inject(HttpClient);

  consultar(filtros: FiltrosImpacto) {
    let params = new HttpParams();
    for (const [campo, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== '') params = params.set(campo, String(valor));
    }
    return this.http.get<ImpactoPatrimonial>(`${environment.apiUrl}/reportes/impacto-patrimonial`, {
      params,
    });
  }
}
