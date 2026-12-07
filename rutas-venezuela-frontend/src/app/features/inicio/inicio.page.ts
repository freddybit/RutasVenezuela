import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { obtenerEtiquetaRol, RolUsuario } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { RespuestaPaginada } from '../../shared/models/paginacion.model';
import { obtenerImagenPatrimonio } from '../../shared/utils/patrimonio-imagen.util';
import { HitoResumen } from '../hitos/models/hito.model';
import { PasaporteCompleto } from '../pasaporte/models/pasaporte.model';
import { RutaResumen } from '../rutas/models/ruta.model';

interface AccesoRapidoRol {
  readonly titulo: string;
  readonly descripcion: string;
  readonly ruta: string;
  readonly icono: string;
  readonly etiqueta?: string;
}

interface PilarPlataforma {
  readonly titulo: string;
  readonly descripcion: string;
  readonly icono: string;
}

const PILARES_PLATAFORMA: readonly PilarPlataforma[] = [
  {
    titulo: 'Patrimonio georreferenciado 3D',
    descripcion:
      'Consulta monumentos, museos y plazas de Venezuela con coordenadas 3D, accesibilidad y horarios oficiales de atención.',
    icono: 'location_on',
  },
  {
    titulo: 'Rutas multimodales con ETA',
    descripcion:
      'Explora circuitos oficiales o diseña itinerarios a medida combinando paradas de transporte, alertas viales y tiempos estimados.',
    icono: 'route',
  },
  {
    titulo: 'Pasaporte Digital y credenciales',
    descripcion:
      'Estampa sellos presenciales, sube de rango cultural, emite credenciales QR seguras y comparte reseñas verificadas.',
    icono: 'badge',
  },
];

const RESUMEN_ROL: Record<RolUsuario, string> = {
  visitante:
    'Explora circuitos turísticos de Venezuela, estampa sellos presenciales en tu Pasaporte Digital, emite credenciales de acceso y comparte reseñas verificadas.',
  administrador:
    'Administra el catálogo maestro de territorio, hitos 3D, rutas fijas, actores del ecosistema, gamificación y reportes gerenciales.',
  ente_publico:
    'Supervisa el estado operativo de los hitos bajo tu competencia territorial, valida incidencias en ruta y audita sellos presenciales.',
  guia:
    'Consulta tus itinerarios asignados, valida credenciales digitales en punto de control, gestiona tus experiencias y monitorea incidencias.',
  comercio:
    'Valida credenciales digitales de visitantes en punto de control, administra tus experiencias promocionales y revisa valoraciones.',
};

const ACCESOS_POR_ROL: Record<RolUsuario, readonly AccesoRapidoRol[]> = {
  visitante: [
    {
      titulo: 'Mi Pasaporte Digital',
      descripcion: 'Consulta tu rango, insignias, sellos presenciales y progreso en rutas.',
      ruta: '/pasaporte',
      icono: 'badge',
      etiqueta: 'Gamificación',
    },
    {
      titulo: 'Explorar Rutas',
      descripcion: 'Descubre circuitos fijos, arma rutas a medida y calcula tu ETA.',
      ruta: '/rutas',
      icono: 'route',
      etiqueta: 'Itinerarios',
    },
    {
      titulo: 'Hitos Patrimoniales',
      descripcion: 'Revisa horarios, accesibilidad y ubicación 3D de monumentos y museos.',
      ruta: '/hitos',
      icono: 'location_on',
    },
    {
      titulo: 'Mis Credenciales',
      descripcion: 'Emite pases digitales de acceso y consulta su código de verificación.',
      ruta: '/credenciales',
      icono: 'qr_code_2',
    },
    {
      titulo: 'Mis Reseñas',
      descripcion: 'Califica hitos visitados y rutas completadas con experiencia verificada.',
      ruta: '/resenas',
      icono: 'reviews',
    },
    {
      titulo: 'Mi Expediente PDF',
      descripcion: 'Descarga tu reporte consolidado de accesibilidad, logros y sellos 3D.',
      ruta: '/reportes/expediente',
      icono: 'picture_as_pdf',
    },
  ],
  administrador: [
    {
      titulo: 'Catálogo de Hitos 3D',
      descripcion: 'Gestiona hitos patrimoniales, horarios y depura ubicaciones 3D.',
      ruta: '/hitos',
      icono: 'location_on',
      etiqueta: 'Patrimonio',
    },
    {
      titulo: 'Rutas Fijas y ETA',
      descripcion: 'Administra circuitos oficiales, secuencia unificada y simulador ETA.',
      ruta: '/rutas',
      icono: 'route',
    },
    {
      titulo: 'Visitantes y Gamificación',
      descripcion: 'Padrón de turistas, rangos de explorador e insignias turísticas.',
      ruta: '/visitantes',
      icono: 'group',
    },
    {
      titulo: 'Credenciales Digitales',
      descripcion: 'Supervisa la emisión, vencimiento y cancelación de pases digitales.',
      ruta: '/credenciales',
      icono: 'qr_code_2',
    },
    {
      titulo: 'División Territorial',
      descripcion: 'Estados, municipios, parroquias y catálogo de horarios oficiales.',
      ruta: '/territorio',
      icono: 'map',
    },
    {
      titulo: 'Reportes y Afluencia',
      descripcion: 'Audita cobertura de rutas, afluencia 3D y expedientes exportables.',
      ruta: '/reportes/afluencia',
      icono: 'analytics',
    },
  ],
  ente_publico: [
    {
      titulo: 'Hitos de mi Competencia',
      descripcion: 'Consulta hitos bajo tu jurisdicción y actualiza su estado operativo.',
      ruta: '/hitos',
      icono: 'account_balance',
      etiqueta: 'Competencia',
    },
    {
      titulo: 'Incidencias por Validar',
      descripcion: 'Verifica reportes en ruta, ratifica severidad y registra prórrogas o cierres.',
      ruta: '/incidencias',
      icono: 'report_problem',
    },
    {
      titulo: 'Auditoría de Pasaportes',
      descripcion: 'Revisa bitácoras de sellos presenciales e invalida registros irregulares.',
      ruta: '/pasaporte',
      icono: 'badge',
    },
    {
      titulo: 'Afluencia Turística (REP-03)',
      descripcion: 'Indicadores geográficos 3D y sellos válidos para control patrimonial.',
      ruta: '/reportes/afluencia',
      icono: 'groups',
    },
    {
      titulo: 'Rutas Turísticas',
      descripcion: 'Evalúa circuitos activos, cobertura e incidencias asociadas.',
      ruta: '/rutas',
      icono: 'route',
    },
    {
      titulo: 'Datos del Ente',
      descripcion: 'Consulta tu decreto de adscripción, nivel territorial y competencias.',
      ruta: '/mi-ente',
      icono: 'domain',
    },
  ],
  guia: [
    {
      titulo: 'Validar Credencial',
      descripcion: 'Verifica pases en punto de control, revisa accesibilidad y registra canje.',
      ruta: '/validar-credencial',
      icono: 'qr_code_scanner',
      etiqueta: 'Punto de control',
    },
    {
      titulo: 'Itinerarios Asignados',
      descripcion: 'Consulta tus rutas adscritas, secuencia de paradas y cálculo ETA.',
      ruta: '/rutas',
      icono: 'route',
    },
    {
      titulo: 'Mis Experiencias',
      descripcion: 'Administra paquetes promocionales asociados a tus rutas asignadas.',
      ruta: '/experiencias',
      icono: 'assignment_ind',
    },
    {
      titulo: 'Datos del Guía',
      descripcion: 'Revisa tu RTN, licencia, especialidades, idiomas y zonas de trabajo.',
      ruta: '/mi-guia',
      icono: 'badge',
    },
  ],
  comercio: [
    {
      titulo: 'Validar Credencial',
      descripcion: 'Escanea o ingresa códigos CRED-... para validar pases y promociones.',
      ruta: '/validar-credencial',
      icono: 'qr_code_scanner',
      etiqueta: 'Punto de control',
    },
    {
      titulo: 'Mis Experiencias',
      descripcion: 'Crea y gestiona paquetes turísticos promocionales con cupos y descuentos.',
      ruta: '/experiencias',
      icono: 'assignment_ind',
    },
    {
      titulo: 'Promociones Vigentes',
      descripcion: 'Consulta el catálogo activo de experiencias promocionales en ruta.',
      ruta: '/promociones',
      icono: 'local_offer',
    },
    {
      titulo: 'Datos del Comercio',
      descripcion: 'Actualiza tu ficha comercial, horario de atención y ubicación 3D.',
      ruta: '/mi-comercio',
      icono: 'storefront',
    },
  ],
};

@Component({
  selector: 'app-inicio-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="max-w-6xl space-y-7 rv-fade-in">
      <!-- Hero editorial de presentación del proyecto con imagen curada -->
      <section
        class="relative overflow-hidden rounded-2xl border border-primary/20 bg-primary text-white shadow-card"
      >
        <img
          src="/images/patrimonio/ruta.jpg"
          alt="Calle histórica y ruta cultural venezolana"
          class="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          class="absolute inset-0 bg-gradient-to-br from-[#0A203A]/95 via-[#14365D]/90 to-[#14365D]/75"
          aria-hidden="true"
        ></div>

        <div class="relative z-10 p-6 sm:p-8 lg:p-10 space-y-6">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div class="space-y-3 max-w-2xl">
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full border border-accent/45 bg-accent/15 px-3 py-0.5 text-xs font-semibold text-accent"
                >
                  <span class="material-symbols-outlined text-[14px]" aria-hidden="true">
                    explore
                  </span>
                  <span>RutasVenezuela · Turismo Cultural</span>
                </span>
                <span class="rounded-full bg-white/12 px-2.5 py-0.5 text-xs font-medium text-white/90">
                  {{ etiquetaRol() }}
                </span>
                @if (sesion()?.subtitulo; as sub) {
                  <span class="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs text-white/85">
                    {{ sub }}
                  </span>
                }
              </div>

              <h1 class="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white">
                @if (sesion(); as usuario) {
                  Bienvenido a RutasVenezuela, {{ usuario.nombre }}
                } @else {
                  Descubre el patrimonio vivo de Venezuela
                }
              </h1>

              <p class="text-sm sm:text-base text-white/85 leading-relaxed">
                {{ descripcionRol() }}
              </p>
            </div>

            @if (accesos().length > 0) {
              <div class="flex flex-wrap items-center gap-2.5 shrink-0">
                <a
                  [routerLink]="accesos()[0].ruta"
                  class="inline-flex min-h-11 md:min-h-10 items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-primary hover:brightness-95 transition-all shadow-sm"
                >
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {{ accesos()[0].icono }}
                  </span>
                  <span>{{ accesos()[0].titulo }}</span>
                </a>
                @if (accesos()[1]; as segundo) {
                  <a
                    [routerLink]="segundo.ruta"
                    class="inline-flex min-h-11 md:min-h-10 items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                  >
                    <span class="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {{ segundo.icono }}
                    </span>
                    <span>{{ segundo.titulo }}</span>
                  </a>
                }
              </div>
            }
          </div>

          <!-- Cinta de cifras reales del catálogo -->
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-white/15">
            <div class="rounded-lg bg-white/10 backdrop-blur-xs px-4 py-2.5">
              <p class="text-[11px] uppercase tracking-wider text-white/75">Hitos disponibles</p>
              <p class="font-mono text-xl font-bold text-white mt-0.5">{{ totalHitos() }}</p>
            </div>
            <div class="rounded-lg bg-white/10 backdrop-blur-xs px-4 py-2.5">
              <p class="text-[11px] uppercase tracking-wider text-white/75">Rutas activas</p>
              <p class="font-mono text-xl font-bold text-white mt-0.5">{{ totalRutas() }}</p>
            </div>
            <div class="col-span-2 sm:col-span-1 rounded-lg bg-white/10 backdrop-blur-xs px-4 py-2.5">
              @if (esVisitante() && resumenPasaporte(); as pas) {
                <p class="text-[11px] uppercase tracking-wider text-white/75">Tu pasaporte digital</p>
                <p class="font-mono text-sm sm:text-base font-bold text-accent mt-1 truncate">
                  {{ pas.rangoActual?.nombreRango ?? 'Explorador Inicial' }} · {{ pas.resumen.sellosValidos }} sellos
                </p>
              } @else {
                <p class="text-[11px] uppercase tracking-wider text-white/75">Navegación instantánea</p>
                <p class="text-xs sm:text-sm font-semibold text-white mt-1">
                  Presiona <kbd class="rounded border border-white/30 px-1.5 py-0.5 font-mono text-[11px]">Ctrl K</kbd> en cualquier vista
                </p>
              }
            </div>
          </div>
        </div>
      </section>

      <!-- Presentación de la plataforma (pilares del proyecto) -->
      <section aria-labelledby="titulo-pilares" class="grid gap-4 md:grid-cols-3">
        <h2 id="titulo-pilares" class="sr-only">¿Qué puedes hacer en RutasVenezuela?</h2>
        @for (pilar of pilares; track pilar.titulo) {
          <article class="rounded-xl border border-border bg-surface p-5 shadow-card flex items-start gap-3.5">
            <span class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">
                {{ pilar.icono }}
              </span>
            </span>
            <div>
              <h3 class="text-sm font-bold text-text">{{ pilar.titulo }}</h3>
              <p class="mt-1 text-xs text-text-muted leading-relaxed">{{ pilar.descripcion }}</p>
            </div>
          </article>
        }
      </section>

      <!-- Tarjeta de progreso del pasaporte (visitante) -->
      @if (esVisitante() && resumenPasaporte(); as pas) {
        <section
          aria-labelledby="titulo-progreso-pasaporte"
          class="rounded-xl border border-primary/25 bg-surface p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                workspace_premium
              </span>
              <h2 id="titulo-progreso-pasaporte" class="text-sm font-bold text-text">
                Tu avance cultural: {{ pas.rangoActual?.nombreRango ?? 'Sin rango aún' }}
              </h2>
              <span class="rounded-full bg-primary-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                {{ pas.resumen.insigniasObtenidas }} / {{ pas.resumen.totalInsignias }} insignias
              </span>
            </div>
            <p class="text-xs text-text-muted">
              @if (pas.siguienteRango; as sig) {
                Llevas <strong class="font-mono text-text">{{ pas.resumen.sellosValidos }}</strong> sellos válidos y
                <strong class="font-mono text-text">{{ pas.resumen.rutasCompletadas }}</strong> recorridos completos.
                Te faltan <strong class="font-mono text-primary">{{ sig.sellosFaltantes }}</strong> sellos para
                <strong>{{ sig.nombreRango }}</strong>.
              } @else {
                Has alcanzado el rango máximo del ecosistema con
                <strong class="font-mono text-text">{{ pas.resumen.sellosValidos }}</strong> sellos válidos.
              }
            </p>
          </div>

          <a
            routerLink="/pasaporte"
            class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover transition-colors"
          >
            <span>Abrir mi pasaporte</span>
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
          </a>
        </section>
      }

      <!-- Recomendaciones dinámicas con datos reales e imágenes curadas -->
      @if (cargandoRecomendaciones()) {
        <section aria-busy="true" class="space-y-3">
          <div class="h-5 w-48 rounded bg-border/70 animate-pulse"></div>
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            @for (item of [1, 2, 3]; track item) {
              <div class="h-56 rounded-xl border border-border bg-surface animate-pulse"></div>
            }
          </div>
        </section>
      } @else {
        @if (rutasRecomendadas().length > 0) {
          <section aria-labelledby="titulo-rutas-recomendadas" class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h2 id="titulo-rutas-recomendadas" class="text-base font-bold text-text">
                  {{ rolActual() === 'guia' ? 'Itinerarios recomendados y activos' : 'Rutas recomendadas para recorrer' }}
                </h2>
                <p class="text-xs text-text-muted">
                  Circuitos culturales vigentes seleccionados del catálogo real del proyecto.
                </p>
              </div>
              <a
                routerLink="/rutas"
                class="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
              >
                <span>Ver todas</span>
                <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
              </a>
            </div>

            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              @for (ruta of rutasRecomendadas(); track ruta.id) {
                @let img = imagenParaRuta(ruta);
                <a
                  [routerLink]="['/rutas', ruta.id]"
                  class="rv-card-hover group overflow-hidden rounded-xl border border-border bg-surface shadow-card flex flex-col"
                >
                  <div class="relative h-36 w-full overflow-hidden bg-bg">
                    <img
                      [src]="img.src"
                      [alt]="ruta.nombreRecorrido + ' — ' + img.alt"
                      class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span
                      class="absolute top-2.5 left-2.5 rounded-full bg-surface/90 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-semibold text-primary capitalize"
                    >
                      Dificultad {{ ruta.nivelDificultad }}
                    </span>
                  </div>

                  <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div class="space-y-1">
                      <h3 class="text-sm font-bold text-text group-hover:text-primary transition-colors line-clamp-2">
                        {{ ruta.nombreRecorrido }}
                      </h3>
                      <p class="text-xs text-text-muted">
                        {{ ruta.municipio }}, {{ ruta.estado }}
                      </p>
                    </div>

                    <div class="flex items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                      <span class="font-mono text-text-muted">
                        {{ ruta.totalHitos }} hitos · {{ ruta.duracion }} min
                      </span>
                      <span class="font-semibold text-primary inline-flex items-center gap-0.5">
                        <span>Explorar</span>
                        <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
                      </span>
                    </div>
                  </div>
                </a>
              }
            </div>
          </section>
        }

        @if (hitosRecomendados().length > 0) {
          <section aria-labelledby="titulo-hitos-recomendados" class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h2 id="titulo-hitos-recomendados" class="text-base font-bold text-text">
                  Hitos patrimoniales destacados
                </h2>
                <p class="text-xs text-text-muted">
                  Monumentos, museos y espacios disponibles con coordenadas 3D y horarios oficiales.
                </p>
              </div>
              <a
                routerLink="/hitos"
                class="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
              >
                <span>Ver catálogo</span>
                <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
              </a>
            </div>

            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              @for (hito of hitosRecomendados(); track hito.id) {
                @let img = imagenParaHito(hito);
                <a
                  [routerLink]="['/hitos', hito.id]"
                  class="rv-card-hover group overflow-hidden rounded-xl border border-border bg-surface shadow-card flex flex-col"
                >
                  <div class="relative h-36 w-full overflow-hidden bg-bg">
                    <img
                      [src]="img.src"
                      [alt]="hito.nombre + ' — ' + img.alt"
                      class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span
                      class="absolute top-2.5 left-2.5 rounded-full bg-surface/90 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-semibold text-primary"
                    >
                      {{ hito.libreAcceso ? 'Libre acceso' : 'Con horario / credencial' }}
                    </span>
                  </div>

                  <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div class="space-y-1">
                      <h3 class="text-sm font-bold text-text group-hover:text-primary transition-colors line-clamp-2">
                        {{ hito.nombre }}
                      </h3>
                      <p class="text-xs text-text-muted">
                        {{ hito.parroquia.nombre }}, {{ hito.municipio.nombre }} · {{ hito.estado.nombre }}
                      </p>
                    </div>

                    <div class="flex items-center justify-between gap-2 pt-2 border-t border-border text-xs">
                      <span class="text-text-muted truncate">
                        {{ hito.categorias.slice(0, 2).join(' · ') || img.etiqueta }}
                      </span>
                      <span class="font-semibold text-primary inline-flex items-center gap-0.5 shrink-0">
                        <span>Ver ficha</span>
                        <span class="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
                      </span>
                    </div>
                  </div>
                </a>
              }
            </div>
          </section>
        }
      }

      <!-- Grilla de accesos principales adaptados al perfil -->
      @if (accesos().length > 0) {
        <section aria-labelledby="titulo-accesos-rapidos" class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 id="titulo-accesos-rapidos" class="text-base font-bold text-text">
              Espacios principales para tu perfil ({{ etiquetaRol() }})
            </h2>
            <span class="text-xs text-text-muted hidden sm:inline">
              Usa <kbd class="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px]">Ctrl K</kbd> para navegar al instante
            </span>
          </div>

          <div class="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            @for (card of accesos(); track card.ruta + card.titulo) {
              <a
                [routerLink]="card.ruta"
                class="rv-card-hover group rounded-xl border border-border bg-surface p-4 shadow-card flex items-start gap-3.5"
              >
                <span
                  class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary group-hover:bg-primary group-hover:text-white transition-colors"
                >
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {{ card.icono }}
                  </span>
                </span>

                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <h3 class="text-sm font-bold text-text group-hover:text-primary transition-colors truncate">
                      {{ card.titulo }}
                    </h3>
                    @if (card.etiqueta) {
                      <span
                        class="rounded-full border border-border bg-bg px-2 py-0.5 text-[10px] font-medium text-text-muted shrink-0"
                      >
                        {{ card.etiqueta }}
                      </span>
                    }
                  </div>
                  <p class="mt-1 text-xs text-text-muted leading-relaxed line-clamp-2">
                    {{ card.descripcion }}
                  </p>
                </div>
              </a>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class InicioPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly http = inject(HttpClient);

  readonly pilares = PILARES_PLATAFORMA;
  readonly sesion = this.authService.sesion;
  readonly rolActual = this.authService.rolActual;
  readonly esVisitante = computed(() => this.rolActual() === 'visitante');
  readonly etiquetaRol = computed(() => obtenerEtiquetaRol(this.rolActual()));
  readonly descripcionRol = computed(() => {
    const rol = this.rolActual();
    return rol
      ? RESUMEN_ROL[rol]
      : 'Plataforma venezolana de turismo cultural inclusivo: explora monumentos georreferenciados 3D, rutas multimodales y tu Pasaporte Digital.';
  });
  readonly accesos = computed<readonly AccesoRapidoRol[]>(() => {
    const rol = this.rolActual();
    return rol ? ACCESOS_POR_ROL[rol] : [];
  });

  readonly cargandoRecomendaciones = signal(true);
  readonly hitosRecomendados = signal<HitoResumen[]>([]);
  readonly rutasRecomendadas = signal<RutaResumen[]>([]);
  readonly totalHitos = signal(0);
  readonly totalRutas = signal(0);
  readonly resumenPasaporte = signal<PasaporteCompleto | null>(null);

  ngOnInit(): void {
    const hitos$ = this.http
      .get<RespuestaPaginada<HitoResumen>>(`${environment.apiUrl}/hitos`, {
        params: { page: '1', limit: '3', estadoOperativo: 'disponible' },
      })
      .pipe(catchError(() => of(null)));

    const rutas$ = this.http
      .get<RespuestaPaginada<RutaResumen>>(`${environment.apiUrl}/rutas`, {
        params: { page: '1', limit: '3', estadoRuta: 'activa' },
      })
      .pipe(catchError(() => of(null)));

    const pasaporte$ = this.esVisitante()
      ? this.http
          .get<PasaporteCompleto>(`${environment.apiUrl}/pasaporte/mi-pasaporte`)
          .pipe(catchError(() => of(null)))
      : of(null);

    forkJoin({ hitos: hitos$, rutas: rutas$, pasaporte: pasaporte$ }).subscribe({
      next: ({ hitos, rutas, pasaporte }) => {
        if (hitos) {
          this.hitosRecomendados.set(hitos.data);
          this.totalHitos.set(hitos.meta.total);
        }
        if (rutas) {
          this.rutasRecomendadas.set(rutas.data);
          this.totalRutas.set(rutas.meta.total);
        }
        this.resumenPasaporte.set(pasaporte);
        this.cargandoRecomendaciones.set(false);
      },
      error: () => {
        this.cargandoRecomendaciones.set(false);
      },
    });
  }

  imagenParaRuta(ruta: RutaResumen) {
    return obtenerImagenPatrimonio({
      categorias: ruta.categorias,
      nombre: ruta.nombreRecorrido,
      tipo: 'ruta',
    });
  }

  imagenParaHito(hito: HitoResumen) {
    return obtenerImagenPatrimonio({
      categorias: hito.categorias,
      nombre: hito.nombre,
      tipo: 'hito',
    });
  }
}
