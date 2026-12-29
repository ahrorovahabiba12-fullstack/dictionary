import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsInt,
    IsString,
    IsOptional,
    IsNotEmpty,
    Min,
} from 'class-validator';

export class CreateTranslationDto {
    @ApiProperty({ example: 1 })
    @IsInt()
    @Min(1)
    dictionary_id!: number;

    @ApiProperty({ example: 1 })
    @IsInt()
    @Min(1)
    word_id!: number;

    @ApiProperty({ example: 1 })
    @IsInt()
    @Min(1)
    meaning_id!: number;

    @ApiProperty({ example: 'apple' })
    @IsString()
    @IsNotEmpty()
    value!: string;

    @ApiProperty({ example: 'apple' })
    @IsString()
    @IsNotEmpty()
    normalized_value!: string;

    @ApiPropertyOptional({ example: 'O‘zbekcha tarjimasi' })
    @IsOptional()
    @IsString()
    notes?: string;

    @ApiPropertyOptional({ example: 1 })
    @IsOptional()
    @IsInt()
    @Min(1)
    position?: number;
}