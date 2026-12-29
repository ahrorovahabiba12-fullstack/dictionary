import { IsEnum, IsInt, IsNotEmpty, Min } from 'class-validator';
import { ThesaurusRelationType } from "../../../common/enum/index";

export class CreateMeaningRelationDto {
    @IsInt()
    @Min(1)
    source_meaning_id!: number;

    @IsInt()
    @Min(1)
    target_meaning_id!: number;

    @IsEnum(ThesaurusRelationType)
    @IsNotEmpty()
    relation_type!: ThesaurusRelationType;
}