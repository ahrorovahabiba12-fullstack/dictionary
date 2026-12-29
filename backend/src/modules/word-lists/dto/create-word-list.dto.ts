import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Min,
} from 'class-validator';

export class CreateWordListDto {
    @ApiProperty({ example: 'Daily Words' })
    @IsString()
    @IsNotEmpty()
    title!: string;

    @ApiPropertyOptional({ example: 'Words to learn every day' })
    @IsOptional()
    @IsString()
    description?: string;

    @ApiProperty({ example: 1 })
    @IsInt()
    @Min(1)
    category_id!: number;

    @ApiPropertyOptional({ example: 1, default: 1 })
    @IsOptional()
    @IsInt()
    @Min(1)
    position?: number;
}