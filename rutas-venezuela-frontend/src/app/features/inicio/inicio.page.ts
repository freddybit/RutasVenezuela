import { Component, computed, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { obtenerEtiquetaRol } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-inicio-page',
  standalone: true,
  template: `
    <div class="max-w-4xl space-y-6">
      <header class="space-y-1">
        <h1 class="text-[22px] leading-[30px] font-bold text-text">
          @if (sesion(); as usuario) {
            Bienvenido, {{ usuario.nombre }}
          } @else {
            Plataforma RutasVenezuela
          }
        </h1>
        <p class="text-sm text-text-muted">
          Gestión y consulta de rutas turísticas y culturales de Venezuela.
        </p>
      </header>

      <section class="grid gap-4 sm:grid-cols-2">
        <article class="rounded-lg border border-border bg-surface p-4 shadow-card space-y-3">
          <div class="flex items-center gap-2 text-primary font-semibold text-sm">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">badge</span>
            <span>Sesión activa</span>
          </div>
          @if (sesion(); as usuario) {
            <dl class="space-y-1.5 text-sm">
              <div class="flex items-baseline justify-between gap-2">
                <dt class="text-text-muted">Actor</dt>
                <dd class="font-medium text-text text-right">{{ usuario.nombre }}</dd>
              </div>
              <div class="flex items-baseline justify-between gap-2">
                <dt class="text-text-muted">Rol</dt>
                <dd class="text-text text-right">{{ etiquetaRol() }}</dd>
              </div>
              @if (usuario.subtitulo) {
                <div class="flex items-baseline justify-between gap-2">
                  <dt class="text-text-muted">Referencia</dt>
                  <dd class="font-mono text-xs text-text text-right">{{ usuario.subtitulo }}</dd>
                </div>
              }
              <div class="flex items-baseline justify-between gap-2">
                <dt class="text-text-muted">Identificadores</dt>
                <dd class="font-mono text-xs text-text-muted text-right">
                  ID {{ usuario.id }} · Perfil {{ usuario.idPerfil }}
                </dd>
              </div>
            </dl>
          } @else {
            <p class="text-sm text-text-muted">
              No hay una sesión iniciada en este navegador.
            </p>
          }
        </article>

        <article class="rounded-lg border border-border bg-surface p-4 shadow-card space-y-3">
          <div class="flex items-center gap-2 text-primary font-semibold text-sm">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">
              check_circle
            </span>
            <span>Entorno configurado</span>
          </div>
          <p class="text-sm text-text-muted">
            API base:
            <code class="font-mono text-xs text-text bg-bg px-1.5 py-0.5 rounded">
              {{ apiUrl }}
            </code>
          </p>
          <p class="text-xs text-text-muted">
            Los módulos de dominio se irán habilitando en el menú lateral conforme avancen las
            especificaciones.
          </p>
        </article>
      </section>
    </div>
  `,
})
export class InicioPageComponent {
  private readonly authService = inject(AuthService);

  readonly sesion = this.authService.sesion;
  readonly etiquetaRol = computed(() => obtenerEtiquetaRol(this.authService.rolActual()));
  readonly apiUrl = environment.apiUrl;
}
