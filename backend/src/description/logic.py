from fastapi import HTTPException, status
from src.description.dao import DescriptionDAO
from src.animal.logic import AnimalLogic

class DescriptionLogic(DescriptionDAO):
    @classmethod
    async def create_description(cls, **values):
        description = await cls.add(**values)
        return await cls.get_one_with_relations(id=description.id)

    @classmethod
    async def update_description(cls, id: int, **values):
        description = await cls.get_one_with_relations(id=id)
        if not description:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Description not found"
            )

        if values:
            await cls.update(id=id, **values)

        return await cls.get_one_with_relations(id=id)

    @classmethod
    async def get_suitable_description(cls, age_category_id: int, animal_id: int):
        if not age_category_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Возрастная категория не определена"
            )
            
        animal = await AnimalLogic.get_one_or_none_by_id(id=animal_id)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Такого животного нет"
            )
            
        description = await cls.get_one_filtered_with_relations(
            animal_id=animal_id,
            age_category_id=age_category_id
        )
        
        if not description:
            descriptions = await cls.get_all_with_relations(animal_id=animal_id)
            if not descriptions:
                descriptions = await cls.get_all_with_relations(kind_id=animal.kind_id)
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
