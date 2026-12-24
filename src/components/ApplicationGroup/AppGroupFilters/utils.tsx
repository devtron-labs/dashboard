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
    ActionMenuItemType,
    FilterSelectPickerProps,
    getUniqueId,
    SelectPickerOptionType,
} from '@devtron-labs/devtron-fe-common-lib'

import { APP_STATUS_FILTER_OPTIONS } from '@Components/app/list-new/Constants'
import LabelSelectorForm from '@Components/app/list-new/LabelSelectorForm'
import { AppListFilterLabelType } from '@Components/app/list-new/types'
import { getTagFiltersPayload } from '@Components/app/list-new/utils'

import {
    AppGroupAppFilters,
    AppGroupFilterCriteriaDTO,
    AppGroupFilterKey,
    AppGroupFilterPickerConfig,
    GetAppFilterPickerConfigParams,
} from './types'

export const EMPTY_APP_GROUP_APP_FILTERS: AppGroupAppFilters = { appStatus: [], project: [], labelSelectors: [] }

const SAVE_SELECTION_AS_FILTER_LABEL = 'Save selection as filter'

/**
 * A small red dot at the end of a filter menu row that is applied, like the one on the filter button
 */
export const getAppliedFilterTrailingItem = (isApplied: boolean): ActionMenuItemType['trailingItem'] =>
    isApplied ? { type: 'icon', config: { name: 'ic-dot', color: 'R500' } } : undefined

export const getHasAppGroupAppFilters = ({ appStatus, project, labelSelectors }: AppGroupAppFilters): boolean =>
    !!(appStatus.length || project.length || labelSelectors.length)

/**
 * Body of the filtered app list, and a saved filter's filterCriteria; empty filters are left out
 */
export const getFilterCriteriaDTO = ({
    appStatus,
    project,
    labelSelectors,
}: AppGroupAppFilters): AppGroupFilterCriteriaDTO => ({
    ...(appStatus.length ? { appStatuses: appStatus } : {}),
    ...(project.length ? { teams: project.map(Number) } : {}),
    ...(labelSelectors.length ? { tagFilters: getTagFiltersPayload(labelSelectors) } : {}),
})

/**
 * A saved filter's filterCriteria back as page filters, e.g. to edit it
 */
export const getAppFiltersFromCriteria = (criteria: AppGroupFilterCriteriaDTO): AppGroupAppFilters => ({
    appStatus: criteria?.appStatuses ?? [],
    project: (criteria?.teams ?? []).map(String),
    labelSelectors: (criteria?.tagFilters ?? []).map(
        (tagFilter) => ({ ...tagFilter, id: getUniqueId() }) as AppListFilterLabelType,
    ),
})

const APP_STATUS_LABEL_MAP: Record<string, string> = Object.fromEntries(
    APP_STATUS_FILTER_OPTIONS.flatMap((group) => group.options).map(({ label, value }) => [
        String(value),
        String(label),
    ]),
)

export const getAppStatusLabel = (status: string): string => APP_STATUS_LABEL_MAP[status] ?? status

const getAppliedOptions = (values: string[], getLabel: (value: string) => string): SelectPickerOptionType[] =>
    values.map((value) => ({ label: getLabel(value), value }))

/**
 * App Status, Project and Tags for a GroupedFilterSelectPicker; shared by the page and the Save/Edit drawer
 */
export const getAppFilterPickerConfig = ({
    idPrefix,
    appFilters,
    onChange,
    projectConfig,
    isArgoInstalled,
    saveSelection,
}: GetAppFilterPickerConfigParams): AppGroupFilterPickerConfig => {
    const getAppFiltersWithOptions = (key: 'appStatus' | 'project', selectedOptions: SelectPickerOptionType[]) => ({
        ...appFilters,
        [key]: selectedOptions.map((option) => String(option.value)),
    })

    const handleApplyFilter =
        (key: 'appStatus' | 'project') =>
        (selectedOptions: SelectPickerOptionType[]): void => {
            onChange(getAppFiltersWithOptions(key, selectedOptions))
        }

    const getSaveSelectionAction = (
        key: 'appStatus' | 'project',
        dataTestId: string,
    ): FilterSelectPickerProps['secondaryFooterAction'] =>
        saveSelection
            ? {
                  text: SAVE_SELECTION_AS_FILTER_LABEL,
                  dataTestId,
                  isDisabled: saveSelection.isDisabled,
                  tooltipContent: saveSelection.tooltipContent,
                  onClick: (selectedOptions) => saveSelection.onSave(getAppFiltersWithOptions(key, selectedOptions)),
              }
            : undefined

    // Rows without a key are dropped, as on the Applications list
    const getAppFiltersWithLabelSelectors = (labelSelectors: AppListFilterLabelType[]) => ({
        ...appFilters,
        labelSelectors: labelSelectors.filter(({ key }) => !!key?.trim()),
    })

    const handleApplyLabelSelectors = (labelSelectors: AppListFilterLabelType[]): void => {
        onChange(getAppFiltersWithLabelSelectors(labelSelectors))
    }

    const renderLabelSelectorForm = (closePopover: () => void, scrollableRef: MutableRefObject<HTMLDivElement>) => (
        <div ref={scrollableRef} className="dc__overflow-auto mxh-400">
            <LabelSelectorForm
                closePopover={closePopover}
                initialLabels={appFilters.labelSelectors}
                onApply={handleApplyLabelSelectors}
                secondaryFooterAction={
                    saveSelection
                        ? {
                              text: SAVE_SELECTION_AS_FILTER_LABEL,
                              dataTestId: `${idPrefix}-tags-save-selection`,
                              isDisabled: saveSelection.isDisabled,
                              tooltipContent: saveSelection.tooltipContent,
                              onClick: (labelSelectors) =>
                                  saveSelection.onSave(getAppFiltersWithLabelSelectors(labelSelectors)),
                          }
                        : undefined
                }
            />
        </div>
    )

    const menuItems: AppGroupFilterPickerConfig['menuItems'] = [
        {
            id: AppGroupFilterKey.PROJECT,
            label: 'Project',
            startIcon: { name: 'ic-folder' },
            trailingItem: getAppliedFilterTrailingItem(!!appFilters.project.length),
        },
        {
            id: AppGroupFilterKey.TAGS,
            label: 'Tags',
            startIcon: { name: 'ic-tag' },
            trailingItem: getAppliedFilterTrailingItem(!!appFilters.labelSelectors.length),
        },
    ]
    // App Status comes from Argo CD, so it is offered only when Argo CD is installed
    if (isArgoInstalled) {
        menuItems.unshift({
            id: AppGroupFilterKey.APP_STATUS,
            label: 'App Status',
            startIcon: { name: 'ic-activity' },
            trailingItem: getAppliedFilterTrailingItem(!!appFilters.appStatus.length),
        })
    }

    return {
        menuItems,
        filterSelectPickerPropsMap: {
            [AppGroupFilterKey.APP_STATUS]: {
                placeholder: 'App Status',
                inputId: `${idPrefix}-app-status`,
                options: APP_STATUS_FILTER_OPTIONS,
                appliedFilterOptions: getAppliedOptions(appFilters.appStatus, getAppStatusLabel),
                handleApplyFilter: handleApplyFilter('appStatus'),
                secondaryFooterAction: getSaveSelectionAction('appStatus', `${idPrefix}-app-status-save-selection`),
                isDisabled: false,
                isLoading: false,
            },
            [AppGroupFilterKey.PROJECT]: {
                placeholder: 'Project',
                inputId: `${idPrefix}-project`,
                options: [{ label: 'Projects', options: projectConfig.projectOptions }],
                appliedFilterOptions: getAppliedOptions(
                    appFilters.project,
                    (teamId) => projectConfig.projectNameMap[teamId] ?? teamId,
                ),
                handleApplyFilter: handleApplyFilter('project'),
                secondaryFooterAction: getSaveSelectionAction('project', `${idPrefix}-project-save-selection`),
                isDisabled: projectConfig.isLoading,
                isLoading: projectConfig.isLoading,
                optionListError: projectConfig.error,
                reloadOptionList: projectConfig.reload,
            },
            [AppGroupFilterKey.TAGS]: {
                variant: 'popover',
                component: renderLabelSelectorForm,
                popoverConfig: { width: 560, position: 'bottom' },
            },
        },
    }
}
