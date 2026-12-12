import { IsArray, IsString } from 'class-validator';

export class ReorderPlaceAttachmentsDto {
  @IsArray()
  @IsString({ each: true })
  attachmentIds!: string[];
}
