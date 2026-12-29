import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class SearchWordsDto {
  @IsOptional() @IsString() @MaxLength(128) q?: string;
  @IsOptional() @IsIn(['a1', 'a2', 'b1', 'b2', 'c1', 'c2']) level?: 'a1' | 'a2' | 'b1' | 'b2' | 'c1' | 'c2';
  @IsOptional() @IsString() @MaxLength(64) pos?: string;
  @IsOptional() @IsIn(['1']) reverse?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) dictionary?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @IsIn(['alphabetical', 'reverse', 'newest', 'oldest']) sort?: 'alphabetical' | 'reverse' | 'newest' | 'oldest';
}
