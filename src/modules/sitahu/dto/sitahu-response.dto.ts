export class SitahuPersonDto {
  ci: string;
  nombre: string;
  paterno: string;
  materno: string;
  fechaNacimiento?: string;
  genero?: string;
  complemento?: string;
  expedido?: string;
  fullName?: string;
  email?: string;
  cargo?: string;
  oficina?: string;
  departamento?: string;
  sigla?: string;
  estructura?: string;
  // IDs del SITAHU (utiles para crear usuarios en sistemas externos)
  idsitahu?: string;
  idcargo?: string;
  idoficina?: string;
  iddepto?: string;
  direccion?: string;
}

export class SitahuResponseDto {
  success: boolean;
  data?: SitahuPersonDto;
  /** Cuando hay multiples resultados, se devuelven aqui para que el frontend elija */
  results?: SitahuPersonDto[];
  multipleResults?: boolean;
  message?: string;
}
