from fastapi import HTTPException, status
from src.description.dao import DescriptionDAO

class DescriptionLogic(DescriptionDAO):
    @classmethod
    async def get_suitable_description(cls, age_category_id: int, animal_id: int):
        if not age_category_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Возрастная категория не определена"
            )

        description = await cls.get_one_filtered_with_relations(
            animal_id=animal_id,
            age_category_id=age_category_id
        )
        
        if not description:
            descriptions = await cls.get_all_with_relations(animal_id=animal_id)
            if not descriptions:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Description not found"
                )
            
            description = max(
                descriptions,
                key=lambda d: int(d.age_category.code)
            )           
        
        return description