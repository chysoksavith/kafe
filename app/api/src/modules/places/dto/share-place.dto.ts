import { IsEmail } from 'class-validator';

export class SharePlaceDto {
  @IsEmail()
  email!: string;
}
