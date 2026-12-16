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

import { GroupedFilterSelectPicker, GroupedFilterSelectPickerProps } from '@devtron-labs/devtron-fe-common-lib'

import { ApplicationsList } from './ApplicationsList'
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
    // Apps the user picked; the apps of an applied saved filter are not picks
    const pickedAppList = selectedGroupFilter ? [] : selectedAppList

    const { menuItems: appFilterMenuItems, filterSelectPickerPropsMap: appFilterPropsMap } = getAppFilterPickerConfig({
        idPrefix: 'app-group-filters',
        appFilters,
        onChange: onChangeAppFilters,
        projectConfig,
        isArgoInstalled,
        // Applying the selection replaces an applied saved filter, and the drawer opens on Match filters.
        // A filter-based saved filter can't keep picked apps, so with apps picked it is disabled.
        saveSelection: {
            onSave: (appFiltersToSave) => openCreateGroup(null, undefined, false, appFiltersToSave),
            isDisabled: !!pickedAppList.length,
            tooltipContent: pickedAppList.length ? 'Remove the picked applications to save filters' : undefined,
        },
    })

    // The picker lists only apps matching App Status, Project and Tags
    const matchingAppOptions = matchingAppIdSet
        ? appListOptions.filter((app) => matchingAppIdSet.has(+app.value))
        : appListOptions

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

    const renderApplications = (closePopover: () => void, scrollableRef: MutableRefObject<HTMLDivElement>) => (
        <ApplicationsList
            appListOptions={matchingAppOptions}
            // With a saved filter applied, nothing shows as picked: a click replaces the saved filter with that app
            selectedAppList={pickedAppList}
            shownAppCount={shownAppCount}
            totalAppCount={appListOptions.length}
            onChange={onSelectApps}
            canSaveSelection={!!pickedAppList.length}
            onSaveSelection={openCreateGroup}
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
                variant: 'popover',
                component: renderApplications,
                popoverConfig: { width: 320, position: 'bottom', alignment: 'start' },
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
