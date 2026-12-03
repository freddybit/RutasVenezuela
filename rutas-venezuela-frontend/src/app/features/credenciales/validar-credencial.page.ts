import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import {
  CambioOrdenEvento,
  CambioPaginacionEvento,
  ColumnaTabla,
  DataTableComponent,
} from '../../shared/components/data-table/data-table.component';
import { OrdenDireccion } from '../../shared/models/paginacion.model';
import { extraerMensajeErrorHttp } from '../../shared/utils/error-http.util';
import {
  CredencialItem,
  VerificacionCredencialRespuesta,
} from './models/credencial.model';
import { CredencialesService } from './services/credenciales.service';

@Component({
  selector: 'app-validar-credencial-page',
  standalone: true,
  imports: [DatePipe, FormsModule, DataTableComponent],
  templateUrl: './validar-credencial.page.html',
})
export class ValidarCredencialPageComponent implements OnInit {
  private readonly credencialesService = inject(CredencialesService);
  private readonly authService = inject(AuthService);

  readonly rolActual = this.authService.rolActual;
  readonly puedeEjecutarCanje = computed(
    () => this.rolActual() === 'guia' || this.rolActual() === 'comercio',
  );

  // Buscador de verificación ([REQ-17], [REQ-29])
  readonly codigoBusqueda = signal('');
  readonly verificando = signal(false);
  readonly errorVerificacion = signal<string | null>(null);
  readonly resultado = signal<VerificacionCredencialRespuesta | null>(null);

  // Canje en punto de control
  readonly usarFechaPersonalizada = signal(false);
  readonly fechaHoraCanjeManual = signal('');
  readonly canjeando = signal(false);
  readonly errorCanje = signal<string | null>(null);
  readonly toastExito = signal<string | null>(null);

  // Historial paginado en servidor
  readonly historial = signal<CredencialItem[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly limit = signal(10);
  readonly sortBy = signal('fechaCredencial');
  readonly order = signal<OrdenDireccion>('DESC');
  readonly q = signal('');
  readonly cargandoHistorial = signal(false);
  readonly errorHistorial = signal<string | null>(null);

  readonly columnasHistorial: readonly ColumnaTabla<CredencialItem>[] = [
    {
      id: 'codigo',
      accessorKey: 'codigoCredencial',
      header: 'Código',
      enableSorting: true,
    },
    {
      id: 'titular',
      accessorFn: (row) => `${row.nombreVisitante} (${row.cedulaVisitante})`,
      header: 'Visitante',
      enableSorting: false,
    },
    {
      id: 'destino',
      accessorFn: (row) =>
        row.tipoDestino === 'hito'
          ? `${row.nombreHito ?? 'Hito'} (Hito)`
          : `${row.tituloExperiencia ?? 'Experiencia'} (Experiencia)`,
      header: 'Destino',
      enableSorting: false,
    },
    {
      id: 'beneficiarios',
      accessorFn: (row) => `${row.cantidadBeneficiarios} pers.`,
      header: 'Beneficiarios',
      enableSorting: false,
    },
    {
      id: 'estadoPase',
      accessorKey: 'estadoPase',
      header: 'Estado',
      enableSorting: true,
    },
    {
      id: 'fechaHoraCanje',
      accessorFn: (row) =>
        row.fechaHoraCanje
          ? `${this.formatearFechaCorta(row.fechaHoraCanje)} (${row.validadorNombre ?? 'Canjeado'})`
          : 'Pendiente',
      header: 'Registro de canje',
      enableSorting: true,
    },
  ];

  ngOnInit(): void {
    this.cargarHistorial();
  }

  verificarCodigo(): void {
    const limpio = this.codigoBusqueda().trim().toUpperCase();
    if (!limpio) {
      this.errorVerificacion.set('Ingresa el código de la credencial (ej. CRED-2026-0001).');
      return;
    }

    this.verificando.set(true);
    this.errorVerificacion.set(null);
    this.errorCanje.set(null);
    this.toastExito.set(null);

    this.credencialesService.verificarPorCodigo(limpio).subscribe({
      next: (res) => {
        this.verificando.set(false);
        this.resultado.set(res);
        const fechaBase = res.credencial.fechaCredencial.slice(0, 10);
        const horaBase = res.credencial.horaCredencial.slice(0, 5);
        this.fechaHoraCanjeManual.set(`${fechaBase}T${horaBase}`);
        this.usarFechaPersonalizada.set(false);
      },
      error: (err) => {
        this.verificando.set(false);
        this.resultado.set(null);
        this.errorVerificacion.set(
          extraerMensajeErrorHttp(err, 'No se pudo verificar el código ingresado.'),
        );
      },
    });
  }

  confirmarCanje(): void {
    const actual = this.resultado();
    if (!actual || !actual.puedeCanjear || this.canjeando()) {
      return;
    }

    this.canjeando.set(true);
    this.errorCanje.set(null);

    const fechaParam =
      this.usarFechaPersonalizada() && this.fechaHoraCanjeManual().trim()
        ? `${this.fechaHoraCanjeManual().trim()}:00`
        : undefined;

    this.credencialesService
      .canjearPorCodigo(actual.credencial.codigoCredencial, fechaParam)
      .subscribe({
        next: (canjeada) => {
          this.canjeando.set(false);
          this.resultado.set({
            ...actual,
            credencial: canjeada,
            puedeCanjear: false,
            motivoBloqueo: 'La credencial fue canjeada satisfactoriamente.',
          });
          this.toastExito.set(
            `Credencial ${canjeada.codigoCredencial} canjeada con éxito en punto de control.`,
          );
          this.cargarHistorial();
        },
        error: (err) => {
          this.canjeando.set(false);
          this.errorCanje.set(
            extraerMensajeErrorHttp(err, 'No se pudo completar el canje de la credencial.'),
          );
        },
      });
  }

  cargarHistorial(): void {
    this.cargandoHistorial.set(true);
    this.errorHistorial.set(null);

    this.credencialesService
      .listarCredenciales({
        page: this.page(),
        limit: this.limit(),
        sortBy: this.sortBy(),
        order: this.order(),
        q: this.q(),
      })
      .subscribe({
        next: (res) => {
          this.historial.set(res.data);
          this.total.set(res.meta.total);
          this.cargandoHistorial.set(false);
        },
        error: (err) => {
          this.cargandoHistorial.set(false);
          this.errorHistorial.set(
            extraerMensajeErrorHttp(err, 'No se pudo cargar el historial de credenciales.'),
          );
        },
      });
  }

  alCambiarPaginacion(ev: CambioPaginacionEvento): void {
    this.page.set(ev.page);
    this.limit.set(ev.limit);
    this.cargarHistorial();
  }

  alCambiarOrden(ev: CambioOrdenEvento): void {
    this.sortBy.set(ev.sortBy || 'fechaCredencial');
    this.order.set(ev.order);
    this.page.set(1);
    this.cargarHistorial();
  }

  alBuscarHistorial(q: string): void {
    this.q.set(q);
    this.page.set(1);
    this.cargarHistorial();
  }

  private formatearFechaCorta(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return iso.slice(0, 10);
    }
    const dia = String(d.getUTCDate()).padStart(2, '0');
    const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
    const anio = d.getUTCFullYear();
    return `${dia}/${mes}/${anio}`;
  }
}
