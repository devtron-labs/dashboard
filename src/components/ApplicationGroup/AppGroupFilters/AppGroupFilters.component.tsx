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

import { MutableRefObject } from 'react'

import {
    GroupedFilterSelectPicker,
    GroupedFilterSelectPickerProps,
    SelectPickerOptionType,
} from '@devtron-labs/devtron-fe-common-lib'

import { SavedFiltersList } from './SavedFiltersList'
import { AppGroupFilterKey, AppGroupFiltersProps } from './types'
import { getAppFilterPickerConfig, getHasAppGroupAppFilters } from './utils'

export const AppGroupFilters = ({
    appListOptions,
    selectedAppList,
    groupFilterOptions,
    selectedGroupFilter,
    envAppIdSet,
    matchingAppIdSet,
    appFilters,
    projectConfig,
    isArgoInstalled,
    shownAppCount,
    canSaveCurrentFilter,
    onSelectSavedFilter,
    onSelectApps,
    onChangeAppFilters,
    openCreateGroup,
    openDeleteGroup,
}: AppGroupFiltersProps) => {
    const { menuItems: appFilterMenuItems, filterSelectPickerPropsMap: appFilterPropsMap } = getAppFilterPickerConfig({
        idPrefix: 'app-group-filters',
        appFilters,
        onChange: onChangeAppFilters,
        projectConfig,
        isArgoInstalled,
    })

    // The picker lists only apps matching App Status, Project and Tags
    const matchingAppOptions = matchingAppIdSet
        ? appListOptions.filter((app) => matchingAppIdSet.has(+app.value))
        : appListOptions

    const handleApplyApps = (selectedOptions: SelectPickerOptionType[]) => {
        onSelectApps(selectedOptions.map(({ label, value }) => ({ label: String(label), value: String(value) })))
    }

    const renderSavedFilters = (closePopover: () => void, scrollableRef: MutableRefObject<HTMLDivElement>) => (
        <SavedFiltersList
            groupFilterOptions={groupFilterOptions}
            selectedGroupFilter={selectedGroupFilter}
            envAppIdSet={envAppIdSet}
            matchingAppIdSet={matchingAppIdSet}
            projectNameMap={projectConfig.projectNameMap}
            onSelect={onSelectSavedFilter}
            openCreateGroup={openCreateGroup}
            openDeleteGroup={openDeleteGroup}
            canSaveCurrentFilter={canSaveCurrentFilter}
            closePopover={closePopover}
            scrollableRef={scrollableRef}
        />
    )

    const filterSelectPickerPropsMap: GroupedFilterSelectPickerProps<AppGroupFilterKey>['filterSelectPickerPropsMap'] =
        {
            [AppGroupFilterKey.SAVED_FILTERS]: {
                variant: 'popover',
                component: renderSavedFilters,
                popoverConfig: { width: 320, position: 'bottom', alignment: 'start' },
            },
            [AppGroupFilterKey.APPLICATIONS]: {
                placeholder: 'Applications',
                inputId: 'app-group-filters-applications',
                options: [
                    {
                        label: `Matching applications (${matchingAppOptions.length} of ${appListOptions.length})`,
                        options: matchingAppOptions,
                    },
                ],
                appliedFilterOptions: [...selectedAppList],
                handleApplyFilter: handleApplyApps,
                isDisabled: false,
                isLoading: false,
                multiSelectProps: { isGroupHeadingSelectable: true },
            },
            ...appFilterPropsMap,
        }

    return (
        <GroupedFilterSelectPicker<AppGroupFilterKey>
            id="app-group-filters"
            width={240}
            triggerLabel={`${shownAppCount}/${appListOptions.length} Applications`}
            isFilterApplied={!!(selectedGroupFilter || selectedAppList.length || getHasAppGroupAppFilters(appFilters))}
            options={[
                {
                    groupLabel: 'Choose apps',
                    items: [
                        {
                            id: AppGroupFilterKey.SAVED_FILTERS,
                            label: 'Saved filters',
                            startIcon: { name: 'ic-application-group' },
                        },
                        {
                            id: AppGroupFilterKey.APPLICATIONS,
                            label: 'Applications',
                            startIcon: { name: 'ic-application' },
                        },
                    ],
                },
                { groupLabel: 'Filter by', items: appFilterMenuItems },
            ]}
            filterSelectPickerPropsMap={filterSelectPickerPropsMap}
        />
    )
}
