import {
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';

export class CreateWordFormDto {
    @IsInt()
    @Min(1)
    word_id!: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    value!: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(32)
    form_type!: string;

    @IsOptional()
    @IsString()
    notes?: string;
}