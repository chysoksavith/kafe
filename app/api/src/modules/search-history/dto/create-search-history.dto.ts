import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSearchHistoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  query!: string;
}
