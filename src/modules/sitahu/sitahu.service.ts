import { Injectable, HttpException, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { SitahuPersonDto, SitahuResponseDto } from './dto/sitahu-response.dto';

@Injectable()
export class SitahuService {
  private readonly logger = new Logger(SitahuService.name);
  private readonly apiUrl: string;
  private readonly authToken: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.apiUrl = this.configService.get<string>('SITAHU_API_URL') || '';
    this.authToken = this.configService.get<string>('SITAHU_AUTH_TOKEN') || '';
  }

  async verifyPerson(ci: string): Promise<SitahuResponseDto> {
    const url = `${this.apiUrl}/${ci}`;
    this.logger.log(`SITAHU REQUEST: POST ${url}`);

    try {
      const response = await firstValueFrom(
        this.httpService.post(
          url,
          {},
          {
            headers: {
              Authorization: this.authToken,
              'Content-Type': 'application/json',
            },
          },
        ),
      );

      const body = response.data;
      this.logger.log(`SITAHU RESPONSE (status ${response.status}): ${JSON.stringify(body).substring(0, 500)}`);

      // Formato real de SITAHU:
      // { search: "7487187", status: "1", list: [{ ci, fullname, email, cargo, ... struct: [...] }] }
      if (body && body.list && Array.isArray(body.list) && body.list.length > 0) {
        const allPersons = body.list.map((raw: any) => this.mapPerson(raw, ci));

        // Si hay mas de 1 resultado, devolver todos para que el frontend elija
        if (allPersons.length > 1) {
          this.logger.log(`SITAHU: ${allPersons.length} resultados encontrados para CI ${ci}`);
          return {
            success: true,
            multipleResults: true,
            results: allPersons,
            data: allPersons[0],
          };
        }

        // Si hay exactamente 1 resultado
        const person = allPersons[0];
        this.logger.log(`SITAHU PERSONA ENCONTRADA: ${person.fullName} (CI: ${person.ci})`);
        return { success: true, data: person };
      }

      // Formato alternativo: { statusC: "1", data: { ci, fullName, ... } }
      if (body?.data && typeof body.data === 'object' && body.data.ci) {
        const person = this.mapPerson(body.data, ci);
        this.logger.log(`SITAHU PERSONA ENCONTRADA (alt): ${person.fullName} (CI: ${person.ci})`);
        return { success: true, data: person };
      }

      this.logger.warn(`SITAHU: Persona no encontrada. Body keys: ${Object.keys(body || {})}`);
      return { success: false, message: 'Persona no encontrada en SITAHU' };
    } catch (error: any) {
      this.logger.error(`SITAHU ERROR for CI ${ci}: ${error.message}`);
      if (error.response?.data) {
        this.logger.error(`SITAHU ERROR data: ${JSON.stringify(error.response.data)}`);
      }
      throw new HttpException(
        `Error al verificar en SITAHU: ${error.message}`,
        error.response?.status || 500,
      );
    }
  }

  private mapPerson(raw: any, ci: string): SitahuPersonDto {
    const fullName = raw.fullname || raw.fullName || raw.nombre_completo || '';

    // Intentar separar nombre completo en partes si no vienen por separado
    let nombre = raw.nombre || raw.nombres || '';
    let paterno = raw.paterno || raw.primer_apellido || '';
    let materno = raw.materno || raw.segundo_apellido || '';

    if (!nombre && fullName) {
      const parts = fullName.split(' ');
      if (parts.length >= 3) {
        // Asume: Nombre Paterno Materno
        nombre = parts[0];
        paterno = parts[1];
        materno = parts.slice(2).join(' ');
      } else if (parts.length === 2) {
        nombre = parts[0];
        paterno = parts[1];
      } else {
        nombre = fullName;
      }
    }

    // Extraer estructura del array struct
    let estructura = '';
    if (raw.struct && Array.isArray(raw.struct) && raw.struct.length > 0) {
      estructura = raw.struct.map((s: any) => s.detalle || s.sigla || '').filter(Boolean).join(' > ');
    } else if (typeof raw.struct === 'string') {
      estructura = raw.struct;
    } else if (raw.estructura) {
      estructura = raw.estructura;
    }

    return {
      ci: raw.ci || ci,
      nombre,
      paterno,
      materno,
      fechaNacimiento: raw.fecha_nacimiento || raw.fechaNacimiento || '',
      genero: raw.genero || raw.sexo || '',
      complemento: raw.complemento || '',
      expedido: raw.expedido || raw.sigla || '',
      fullName,
      email: raw.email || '',
      cargo: raw.cargo || '',
      oficina: raw.oficina || '',
      departamento: raw.departamento || '',
      sigla: raw.sigla || '',
      estructura,
      idsitahu: raw.idsitahu || '',
      idcargo: raw.idcargo || '',
      idoficina: raw.idoficina || '',
      iddepto: raw.iddepto || '',
      direccion: raw.direccion || '',
    };
  }
}
