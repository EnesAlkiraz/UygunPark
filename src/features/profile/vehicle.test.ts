import { describe, expect, it } from 'vitest'
import { fromDbVehicle, isProfileComplete, toDbVehicle } from './vehicle'

describe('vehicle mapping', () => {
  it('UI sınıflarını mevcut enum değerlerine çevirir', () => {
    expect(toDbVehicle('motorcycle')).toEqual({ vehicle_class: 'motorcycle', length_band: 'lt_4m' })
    expect(toDbVehicle('car')).toEqual({ vehicle_class: 'car', length_band: 'm_4_to_4_5' })
    expect(toDbVehicle('suv')).toEqual({ vehicle_class: 'suv', length_band: 'gt_4_5' })
    expect(toDbVehicle('commercial')).toEqual({ vehicle_class: 'commercial', length_band: 'gt_4_5' })
  })

  it('ters eşlemeyi korur', () => {
    expect(fromDbVehicle('car')).toBe('car')
    expect(fromDbVehicle('suv')).toBe('suv')
    expect(fromDbVehicle('motorcycle')).toBe('motorcycle')
    expect(fromDbVehicle('commercial')).toBe('commercial')
  })

  it('profil tamamını kontrol eder', () => {
    expect(isProfileComplete({ displayName: 'Ada', vehicleClass: 'car', declaredAdult: true })).toBe(true)
    expect(isProfileComplete({ displayName: null, vehicleClass: 'car', declaredAdult: true })).toBe(false)
  })
})
