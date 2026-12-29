import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Min,
} from 'class-validator';

export class CreateWordListCategoryDto {
    @ApiPropertyOptional({ example: 1 })
    @IsOptional()
    @IsInt()
    @Min(1)
    user_id?: number;

    @ApiProperty({ example: 1 })
    @IsInt()
    @Min(1)
    dictionary_id!: number;

    @ApiPropertyOptional({ example: 1, nullable: true })
    @IsOptional()
    @IsInt()
    @Min(1)
    parent_id?: number | null;

    @ApiProperty({ example: 'English Vocabulary' })
    @IsString()
    @IsNotEmpty()
    title!: string;

    @ApiPropertyOptional({ example: 'My English words' })
    @IsOptional()
    @IsString()
    description?: string;

    @ApiPropertyOptional({ example: 1, default: 1 })
    @IsOptional()
    @IsInt()
    @Min(1)
    position?: number;
}