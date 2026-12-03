import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-inicio-page',
  standalone: true,
  template: `
    <div class="max-w-4xl space-y-6">
      <header class="space-y-1">
        <h1 class="text-[22px] leading-[30px] font-bold text-text">
          Plataforma RutasVenezuela
        </h1>
        <p class="text-sm text-text-muted">
          Gestión y consulta de rutas turísticas y culturales de Venezuela.
        </p>
      </header>

      <section class="grid gap-4 sm:grid-cols-2">
        <article class="rounded-lg border border-border bg-surface p-4 shadow-card space-y-2">
          <div class="flex items-center gap-2 text-primary font-semibold text-sm">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">info</span>
            <span>Estado de la sesión</span>
          </div>
          @if (sesion(); as usuario) {
            <p class="text-sm text-text">
              Conectado como <strong>{{ usuario.nombre }}</strong>
              (<span class="font-mono text-xs text-text-muted">{{ usuario.rol }}</span>).
            </p>
          } @else {
            <p class="text-sm text-text-muted">
              No hay una sesión iniciada en este navegador.
            </p>
          }
        </article>

        <article class="rounded-lg border border-border bg-surface p-4 shadow-card space-y-2">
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
        </article>
      </section>
    </div>
  `,
})
export class InicioPageComponent {
  private readonly authService = inject(AuthService);

  readonly sesion = this.authService.sesion;
  readonly apiUrl = environment.apiUrl;
}
