import { DataSource } from 'typeorm';

export interface SystemFormOption {
  id: number | string;
  nombre: string;
}

export interface SystemFormOptions {
  [key: string]: SystemFormOption[];
}

export interface ExternalUserResult {
  externalUserId: number;
  username: string;
  fullName: string;
  message: string;
}

export interface CreateExternalUserDto {
  ci: string;
  username: string;
  password: string;
  fullName: string;
  email?: string;
  [key: string]: any;
}

export interface DuplicateCheckResult {
  exists: boolean;
  field?: string;
}

export interface ISystemAdapter {
  readonly systemName: string;

  checkDuplicate(ci: string, username: string, dataSource: DataSource, email?: string): Promise<DuplicateCheckResult>;

  getFormOptions(dataSource: DataSource): Promise<SystemFormOptions>;

  createUser(data: CreateExternalUserDto, dataSource: DataSource): Promise<ExternalUserResult>;
}
