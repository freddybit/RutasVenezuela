import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { noAuthGuard } from './core/guards/no-auth.guard';
import { rolGuard } from './core/guards/rol.guard';
import { ShellComponent } from './core/layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [noAuthGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPageComponent),
  },
  {
    path: 'registro',
    canActivate: [noAuthGuard],
    loadComponent: () =>
      import('./features/auth/registro.page').then((m) => m.RegistroPageComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/inicio/inicio.page').then((m) => m.InicioPageComponent),
      },
      {
        path: 'ra/puntos',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () =>
          import('./features/realidad-aumentada/ra-puntos.page').then(
            (m) => m.RaPuntosPageComponent,
          ),
      },
      {
        path: 'ra',
        loadComponent: () =>
          import('./features/realidad-aumentada/ra-proximidad.page').then(
            (m) => m.RaProximidadPageComponent,
          ),
      },
      {
        path : 'vias',
        loadComponent: () =>
          import('./features/vias/vias.page').then((m) => m.ViasPage),
      },
      {
        path: 'paradas',
        loadComponent: () => import('./features/paradas/paradas.page').then((m) => m.ParadasPage),
      },
      {
        path: 'territorio',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () =>
          import('./features/territorio/territorio.page').then((m) => m.TerritorioPageComponent),
      },
      {
        path: 'hitos',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/hitos/hitos.page').then((m) => m.HitosPageComponent),
      },
      {
        path: 'hitos/nuevo',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () =>
          import('./features/hitos/hito-form.page').then((m) => m.HitoFormPageComponent),
      },
      {
        path: 'hitos/cronogramas',
        canActivate: [rolGuard],
        data: { roles: ['administrador', 'ente_publico'] },
        loadComponent: () =>
          import('./features/cronogramas/cronogramas-localizador.page').then(
            (m) => m.CronogramasLocalizadorPageComponent,
          ),
      },
      {
        path: 'hitos/:idHito/cronogramas',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/cronogramas/cronogramas.page').then((m) => m.CronogramasPageComponent),
      },
      {
        path: 'hitos/:id/editar',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () =>
          import('./features/hitos/hito-form.page').then((m) => m.HitoFormPageComponent),
      },
      {
        path: 'hitos/:id',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/hitos/hito-detalle.page').then((m) => m.HitoDetallePageComponent),
      },
      {
        path: 'agenda',
        canActivate: [rolGuard],
        data: {
          roles: ['visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/cronogramas/cronogramas-localizador.page').then(
            (m) => m.CronogramasLocalizadorPageComponent,
          ),
      },
      {
        path: 'administradores',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () => import('./features/administradores/administradores.page').then((m) => m.AdministradoresPage),
      },
      {
        path: 'entes',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () =>
          import('./features/entes/entes.page').then((m) => m.EntesPageComponent),
      },
      {
        path: 'mi-ente',
        canActivate: [rolGuard],
        data: { roles: ['ente_publico'] },
        loadComponent: () =>
          import('./features/entes/mi-ente.page').then((m) => m.MiEntePageComponent),
      },
      {
        path: 'guias',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/guias/guias.page').then((m) => m.GuiasPageComponent),
      },
      {
        path: 'mi-guia',
        canActivate: [rolGuard],
        data: { roles: ['guia'] },
        loadComponent: () =>
          import('./features/guias/mi-guia.page').then((m) => m.MiGuiaPageComponent),
      },
      {
        path: 'comercios',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/comercios/comercios.page').then((m) => m.ComerciosPageComponent),
      },
      {
        path: 'mi-comercio',
        canActivate: [rolGuard],
        data: { roles: ['comercio'] },
        loadComponent: () =>
          import('./features/comercios/mi-comercio.page').then((m) => m.MiComercioPageComponent),
      },
      {
        path: 'promociones',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
          modoVista: 'promociones',
        },
        loadComponent: () =>
          import('./features/experiencias/experiencias.page').then(
            (m) => m.ExperienciasPageComponent,
          ),
      },
      {
        path: 'experiencias',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'guia', 'comercio'],
          modoVista: 'gestion',
        },
        loadComponent: () =>
          import('./features/experiencias/experiencias.page').then(
            (m) => m.ExperienciasPageComponent,
          ),
      },
      {
        path: 'pasaporte',
        canActivate: [rolGuard],
        data: { roles: ['visitante', 'administrador', 'ente_publico'] },
        loadComponent: () =>
          import('./features/pasaporte/pasaporte.page').then((m) => m.PasaportePageComponent),
      },
      {
        path: 'perfil',
        canActivate: [rolGuard],
        data: { roles: ['visitante'] },
        loadComponent: () =>
          import('./features/visitantes/perfil-visitante.page').then(
            (m) => m.PerfilVisitantePageComponent,
          ),
      },
      {
        path: 'visitantes',
        canActivate: [rolGuard],
        data: { roles: ['administrador'] },
        loadComponent: () =>
          import('./features/visitantes/visitantes-admin.page').then(
            (m) => m.VisitantesAdminPageComponent,
          ),
      },
      {
        path: 'rutas',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/rutas/rutas.page').then((m) => m.RutasPageComponent),
      },
      {
        path: 'rutas/:id',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/rutas/ruta-detalle.page').then((m) => m.RutaDetallePageComponent),
      },
      {
        path: 'credenciales',
        canActivate: [rolGuard],
        data: { roles: ['visitante', 'administrador'] },
        loadComponent: () =>
          import('./features/credenciales/credenciales.page').then(
            (m) => m.CredencialesPageComponent,
          ),
      },
      {
        path: 'validar-credencial',
        canActivate: [rolGuard],
        data: { roles: ['guia', 'comercio', 'administrador'] },
        loadComponent: () =>
          import('./features/credenciales/validar-credencial.page').then(
            (m) => m.ValidarCredencialPageComponent,
          ),
      },
      {
        path: 'resenas',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/resenas/resenas.page').then((m) => m.ResenasPageComponent),
      },
      {
        path: 'incidencias',
        canActivate: [rolGuard],
        data: {
          roles: ['administrador', 'ente_publico', 'visitante', 'guia', 'comercio'],
        },
        loadComponent: () =>
          import('./features/incidencias/incidencias.page').then(
            (m) => m.IncidenciasPageComponent,
          ),
      },
      {
        path: 'reportes/expediente',
        canActivate: [rolGuard],
        data: { roles: ['visitante', 'administrador'] },
        loadComponent: () =>
          import('./features/reportes/expediente-reporte.page').then(
            (m) => m.ExpedienteReportePageComponent,
          ),
      },
      {
        path: 'reportes/cobertura-rutas',
        canActivate: [rolGuard],
        data: { roles: ['visitante', 'guia', 'administrador', 'ente_publico'] },
        loadComponent: () =>
          import('./features/reportes/cobertura-rutas-reporte.page').then(
            (m) => m.CoberturaRutasReportePageComponent,
          ),
      },
      {
        path: 'reportes/afluencia',
        canActivate: [rolGuard],
        data: { roles: ['administrador', 'ente_publico'] },
        loadComponent: () =>
          import('./features/reportes/afluencia-hitos-reporte.page').then(
            (m) => m.AfluenciaHitosReportePageComponent,
          ),
      },
      {
        path: 'reportes/liquidacion',
        canActivate: [rolGuard],
        data: { roles: ['guia', 'comercio'] },
        loadComponent: () =>
          import('./features/reportes/liquidacion-credenciales-reporte.page').then(
            (m) => m.LiquidacionCredencialesReportePageComponent,
          ),
      },
      {
        path: 'reportes/impacto-patrimonial',
        canActivate: [rolGuard],
        data: { roles: ['ente_publico'] },
        loadComponent: () =>
          import('./features/reportes/impacto-patrimonial-reporte.page').then(
            (m) => m.ImpactoPatrimonialReportePageComponent,
          ),
      },
      {
        path: 'reportes/monitoreo-vias',
        canActivate: [rolGuard],
        data: { roles: ['administrador', 'ente_publico'] },
        loadComponent: () =>
          import('./features/reportes/monitoreo-infraestructura-reporte.page').then(
            (m) => m.MonitoreoInfraestructuraReportePageComponent,
          ),
      },
      {
        path: 'reportes/cobertura-territorial',
        canActivate: [rolGuard],
        data: { roles: ['administrador', 'ente_publico'] },
        loadComponent: () =>
          import('./features/reportes/cobertura-territorial-reporte.page').then(
            (m) => m.CoberturaTerritorialReportePageComponent,
          ),
      },
      {
        path: 'reportes/cobertura-ra',
        canActivate: [rolGuard],
        data: { roles: ['administrador', 'ente_publico'] },
        loadComponent: () =>
          import('./features/reportes/cobertura-ra-reporte.page').then(
            (m) => m.CoberturaRaReportePageComponent,
          ),
      },
      {
        path: 'reportes/historial-visitante',
        canActivate: [rolGuard],
        data: { roles: ['visitante', 'administrador'] },
        loadComponent: () =>
          import('./features/reportes/historial-visitante-reporte.page').then(
            (m) => m.HistorialVisitanteReportePageComponent,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
