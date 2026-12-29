import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateCollocationDto {
    @IsInt()
    @Min(1)
    meaning_id!: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    value!: string;

    @IsOptional()
    @IsString()
    @MaxLength(128)
    normalized_value?: string;

    @IsOptional()
    @IsString()
    notes?: string;

    @IsOptional()
    @IsInt()
    @Min(1)
    position?: number;
}