import { Type } from "class-transformer";
import {
  ValidateIf,
  ArrayUnique,
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
  IsDefined,
} from "class-validator";
class SectionDto {
  @IsIn(["hero", "text", "products", "categories", "faq", "bundle"]) kind!: string;
  @ValidateIf((s) => s.kind === "bundle" || s.productIds !== undefined)
  @IsArray()
  @ArrayUnique()
  @ArrayMinSize(2)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  productIds?: string[];
  @IsString() @MaxLength(160) title!: string;
  @IsString() @MaxLength(3000) body!: string;
  @IsOptional() @Matches(/^https:\/\/[^\s]+$/) @MaxLength(1600) image?: string;
}
class DesignDto {
  @IsIn(["workshop", "atelier", "coast"]) theme!: string;
  @IsIn(["Arial", "Georgia", "Verdana", "Helvetica", "Tahoma", "Courier New"]) font!: string;
  @Matches(/^#[\da-f]{6}$/i) accent!: string;
  @IsArray() @ArrayMaxSize(6) @Matches(/^[a-z0-9-]+$/, { each: true }) links!: string[];
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SectionDto)
  sections!: SectionDto[];
}
export class SaveDesignDto {
  @IsBoolean() publish!: boolean;
  @IsDefined() @ValidateNested() @Type(() => DesignDto) design!: DesignDto;
}
