import { describe, expect, it } from 'vitest'
import { fromDbVehicle, isProfileComplete, toDbVehicle } from './vehicle'

describe('vehicle mapping', () => {
  it('UI sınıflarını mevcut enum değerlerine çevirir', () => {
    expect(toDbVehicle('binek')).toEqual({ vehicle_class: 'car', length_band: 'lt_4m' })
    expect(toDbVehicle('sedan')).toEqual({ vehicle_class: 'car', length_band: 'm_4_to_4_5' })
    expect(toDbVehicle('suv')).toEqual({ vehicle_class: 'suv', length_band: 'gt_4_5' })
    expect(toDbVehicle('ticari')).toEqual({ vehicle_class: 'motorcycle', length_band: 'gt_4_5' })
  })

  it('ters eşlemeyi korur', () => {
    expect(fromDbVehicle('car', 'lt_4m')).toBe('binek')
    expect(fromDbVehicle('car', 'm_4_to_4_5')).toBe('sedan')
    expect(fromDbVehicle('suv', 'gt_4_5')).toBe('suv')
    expect(fromDbVehicle('motorcycle', 'gt_4_5')).toBe('ticari')
  })

  it('profil tamamını kontrol eder', () => {
    expect(isProfileComplete({ displayName: 'Ada', vehicleClass: 'binek', declaredAdult: true })).toBe(true)
    expect(isProfileComplete({ displayName: null, vehicleClass: 'binek', declaredAdult: true })).toBe(false)
  })
})
