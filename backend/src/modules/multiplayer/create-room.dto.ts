import {
    IsArray,
    IsInt,
    IsOptional,
    Min,
} from 'class-validator';

export class CreateRoomDto {
    @IsOptional()
    @IsArray()
    @IsInt({ each: true })
    categoryIds?: number[];

    @IsOptional()
    @IsArray()
    @IsInt({ each: true })
    wordIds?: number[];

    @IsOptional()
    @IsInt()
    @Min(1)
    wordCount?: number = 10;
}