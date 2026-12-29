import { IsInt, Min } from 'class-validator';

export class CreateMeaningPropertyDto {
    @IsInt()
    @Min(1)
    meaning_id!: number;

    @IsInt()
    @Min(1)
    property_id!: number;
}