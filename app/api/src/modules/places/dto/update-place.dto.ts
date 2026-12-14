import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PlaceVisibility } from '../../../generated/prisma/client.js';
import { PLACE_TAG_SLUGS, type PlaceTagSlug } from '../place-tags.js';

export class UpdatePlaceDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  neighborhood?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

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
  @IsEnum(PlaceVisibility)
  visibility?: PlaceVisibility;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PLACE_TAG_SLUGS.length)
  @IsIn(PLACE_TAG_SLUGS, { each: true })
  tags?: PlaceTagSlug[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  addAttachmentIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  removeAttachmentIds?: string[];
}
