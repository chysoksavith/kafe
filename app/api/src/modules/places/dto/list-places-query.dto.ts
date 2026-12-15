import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** Normalizes repeated query params (?tags=a&tags=b) into a comma-separated string. */
function coerceCommaSeparated({ value }: { value: unknown }): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).join(',');
  }
  return value;
}

export class ListPlacesQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bbox?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  cursor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  categorySlug?: string;

  @IsOptional()
  @Transform(coerceCommaSeparated)
  @IsString()
  @MaxLength(250)
  tags?: string;

  @IsOptional()
  @IsIn(['all', 'nearby', 'saved', 'mine', 'public', 'shared'])
  filter?: 'all' | 'nearby' | 'saved' | 'mine' | 'public' | 'shared';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(50)
  radiusKm?: number;
}
