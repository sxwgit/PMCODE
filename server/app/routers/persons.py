"""Persons router."""

from fastapi import APIRouter, HTTPException
from app.models import PersonCreate, PersonUpdate
from app.services import person_service

router = APIRouter(prefix="/persons", tags=["persons"])


@router.get("")
def list_persons():
    return person_service.list_persons()


@router.get("/{person_id}")
def get_person(person_id: str):
    person = person_service.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    return person


@router.post("", status_code=201)
def create_person(input_data: PersonCreate):
    return person_service.create_person(input_data)


@router.put("/{person_id}")
def update_person(person_id: str, input_data: PersonUpdate):
    person = person_service.update_person(person_id, input_data)
    if not person:
        raise HTTPException(404, "Person not found")
    return person


@router.delete("/{person_id}", status_code=204)
def delete_person(person_id: str):
    if not person_service.delete_person(person_id):
        raise HTTPException(404, "Person not found")


@router.get("/{person_id}/tasks")
def get_person_tasks(person_id: str):
    person = person_service.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    return person_service.get_person_tasks(person_id)


@router.get("/{person_id}/workload")
def get_person_workload(person_id: str):
    person = person_service.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    return person_service.get_person_workload(person_id)
