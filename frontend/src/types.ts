/** Who added a record, and a version that goes up with each change, so an edit can tell if it is out of date. */
export interface Tracked {
  id: number
  added_by: string
  version: number
}

export interface Zone {
  name: string
  label: string
}
