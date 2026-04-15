from fastapi import HTTPException, status
from src.description.dao import DescriptionDAO
from src.classifiers.logic import ClassifierLogic

class DescriptionLogic(DescriptionDAO):
    @classmethod
    async def get_suitable_description(cls, age_category_id: int, animal_id: int):
        if not age_category_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Возрастная категория не определена"
            )

        description = await cls.get_one_or_none(
            animal_id=animal_id,
            age_category_id=age_category_id
        )
        
        if not description:
            descriptions = await cls.get_all(animal_id=animal_id)
            if not descriptions:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Description not found"
                )
            
            description = descriptions[-1]              
        
        return description