/*
 * Copyright (c) 2024. Devtron Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { MouseEvent, MutableRefObject } from 'react'

import {
    ActionMenuItemType,
    GroupedFilterSelectPickerMapValue,
    OptionType,
    SelectPickerOptionType,
    ServerErrors,
} from '@devtron-labs/devtron-fe-common-lib'

import { LabelSelectorPayloadType } from '@Components/app/list-new/AppListType'
import { AppListFilterLabelType } from '@Components/app/list-new/types'

import { GroupOptionType } from '../AppGroup.types'

export enum AppGroupFilterKey {
    SAVED_FILTERS = 'savedFilters',
    APPLICATIONS = 'applications',
    APP_STATUS = 'appStatus',
    PROJECT = 'project',
    TAGS = 'tags',
}

/**
 * App Status, Project and Tags applied on the page
 */
export interface AppGroupAppFilters {
    appStatus: string[]
    /**
     * Project (team) ids as strings
     */
    project: string[]
    labelSelectors: AppListFilterLabelType[]
}

/**
 * Body of POST /app/list/group/{envId}, and `filterCriteria` of a filter-based saved filter
 */
export interface AppGroupFilterCriteriaDTO {
    appStatuses?: string[]
    teams?: number[]
    tagFilters?: LabelSelectorPayloadType[]
}

export enum ChooseAppsBy {
    PICK = 'pick',
    MATCH = 'match',
}

export interface ProjectOptionsConfig {
    projectOptions: SelectPickerOptionType[]
    projectNameMap: Record<string, string>
    isLoading: boolean
    error: ServerErrors | null
    reload: () => void
}

/**
 * "Save selection as filter" in App Status, Project and Tags
 */
export interface AppGroupSaveSelectionConfig {
    /**
     * Gets the filters as they are once the selection is applied
     */
    onSave: (appFilters: AppGroupAppFilters) => void
    isDisabled: boolean
    tooltipContent?: string
}

export interface GetAppFilterPickerConfigParams {
    idPrefix: string
    appFilters: AppGroupAppFilters
    onChange: (appFilters: AppGroupAppFilters) => void
    projectConfig: ProjectOptionsConfig
    isArgoInstalled: boolean
    /**
     * Only on the page, not in the Save/Edit drawer
     */
    saveSelection?: AppGroupSaveSelectionConfig
}

export type AppFilterPickerKey = AppGroupFilterKey.APP_STATUS | AppGroupFilterKey.PROJECT | AppGroupFilterKey.TAGS

export interface AppGroupFilterPickerConfig {
    menuItems: ActionMenuItemType<AppFilterPickerKey>[]
    filterSelectPickerPropsMap: Record<AppFilterPickerKey, GroupedFilterSelectPickerMapValue>
}

export interface SavedFiltersListProps {
    groupFilterOptions: GroupOptionType[]
    selectedGroupFilter: GroupOptionType | null
    envAppIdSet: Set<number>
    /**
     * Ids of apps matching App Status, Project and Tags; null when none of them is applied
     */
    matchingAppIdSet: Set<number> | null
    projectNameMap: Record<string, string>
    onSelect: (group: GroupOptionType | null) => void
    /**
     * appFiltersToSave: from App Status, Project or Tags, the filters as they are once the selection is applied
     */
    openCreateGroup: (e: MouseEvent, groupId?: string, isEdit?: boolean, appFiltersToSave?: AppGroupAppFilters) => void
    openDeleteGroup: (e: MouseEvent, groupId: string) => void
    canSaveCurrentFilter: boolean
    closePopover: () => void
    /**
     * Scroll container of the list, from the popover; the popover is positioned only once it is set
     */
    scrollableRef: MutableRefObject<HTMLDivElement>
}

export interface ApplicationsListProps {
    /**
     * Apps that match App Status, Project and Tags
     */
    appListOptions: OptionType[]
    selectedAppList: readonly OptionType[]
    shownAppCount: number
    totalAppCount: number
    onChange: (apps: OptionType[]) => void
    /**
     * Shown when apps are picked and no saved filter is applied
     */
    canSaveSelection: boolean
    onSaveSelection: (e: MouseEvent) => void
    closePopover: () => void
    scrollableRef: MutableRefObject<HTMLDivElement>
}

export interface AppGroupFiltersProps
    extends Pick<
        SavedFiltersListProps,
        | 'groupFilterOptions'
        | 'selectedGroupFilter'
        | 'envAppIdSet'
        | 'matchingAppIdSet'
        | 'openCreateGroup'
        | 'openDeleteGroup'
        | 'canSaveCurrentFilter'
    > {
    appListOptions: OptionType[]
    selectedAppList: readonly OptionType[]
    appFilters: AppGroupAppFilters
    projectConfig: ProjectOptionsConfig
    isArgoInstalled: boolean
    shownAppCount: number
    onSelectSavedFilter: (group: GroupOptionType | null) => void
    onSelectApps: (apps: OptionType[]) => void
    onChangeAppFilters: (appFilters: AppGroupAppFilters) => void
}

export interface AppGroupFilterChipsProps {
    appFilters: AppGroupAppFilters
    projectNameMap: Record<string, string>
    onChangeAppFilters: (appFilters: AppGroupAppFilters) => void
    onClearAll: () => void
    /**
     * Chips for the saved filter and picked apps; not shown in the Save/Edit drawer
     */
    selection?: {
        selectedGroupFilter: GroupOptionType | null
        selectedAppList: readonly OptionType[]
        onRemoveSavedFilter: () => void
        onRemoveApp: (appId: string) => void
    }
}

export interface CreateAppGroupFilterModeConfig {
    defaultChooseAppsBy: ChooseAppsBy
    initialAppFilters: AppGroupAppFilters
    projectConfig: ProjectOptionsConfig
    isArgoInstalled: boolean
}
