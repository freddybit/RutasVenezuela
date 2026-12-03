interface ErrorConDriverPg {
  code?: string;
  constraint?: string;
  driverError?: {
    code?: string;
    constraint?: string;
  };
}

/** Determina si un error lanzado por TypeORM/`pg` corresponde a un código SQLSTATE dado. */
export function esCodigoPg(error: unknown, codigoEsperado: string): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as ErrorConDriverPg;
  return err.code === codigoEsperado || err.driverError?.code === codigoEsperado;
}

/** Obtiene el nombre de la restricción PostgreSQL asociada al error si existe. */
export function obtenerConstraintPg(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const err = error as ErrorConDriverPg;
  return err.driverError?.constraint ?? err.constraint;
}
