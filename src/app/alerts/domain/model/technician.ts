export const TECHNICIAN_SPECIALTIES = ['ELECTRICAL', 'REFRIGERATION', 'HVAC', 'KITCHEN_EQUIPMENT', 'GENERAL'] as const;
export type TechnicianSpecialty = typeof TECHNICIAN_SPECIALTIES[number];

export interface Technician {
  readonly id: string;
  readonly fullName: string;
  readonly specialty: TechnicianSpecialty;
  readonly phone: string | null;
  readonly email: string | null;
  readonly company: string | null;
  readonly certificationNumber: string | null;
  readonly certificationExpiresOn: string | null;
  readonly isCertified: boolean;
  readonly isAvailable: boolean;
}

export type TechnicianDraft = Pick<Technician,
  'fullName' | 'specialty' | 'phone' | 'email' | 'company' | 'certificationNumber' | 'certificationExpiresOn'>;
