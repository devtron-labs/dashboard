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

import { Chip } from '@devtron-labs/devtron-fe-common-lib'

import { getLabelSelectorChipValue } from '@Components/app/list-new/utils'

import { AppGroupFilterChipsProps } from './types'
import { getAppStatusLabel } from './utils'

export const AppGroupFilterChips = ({
    appFilters,
    projectNameMap,
    onChangeAppFilters,
    onClearAll,
    selection,
}: AppGroupFilterChipsProps) => {
    const { appStatus, project, labelSelectors } = appFilters

    const getRemoveValueHandler = (key: 'appStatus' | 'project', value: string) => () =>
        onChangeAppFilters({ ...appFilters, [key]: appFilters[key].filter((item) => item !== value) })

    const getRemoveLabelSelectorHandler = (id: string) => () =>
        onChangeAppFilters({ ...appFilters, labelSelectors: labelSelectors.filter((selector) => selector.id !== id) })

    const getSelectionChips = () => {
        if (!selection) {
            return []
        }

        const { selectedGroupFilter, selectedAppList, onRemoveSavedFilter, onRemoveApp } = selection

        if (selectedGroupFilter) {
            return [
                <Chip
                    key="saved-filter"
                    label="Saved filter"
                    value={selectedGroupFilter.label}
                    onRemove={onRemoveSavedFilter}
                />,
            ]
        }

        return selectedAppList.map((app) => (
            <Chip
                key={`application-${app.value}`}
                label="Applications"
                value={app.label}
                onRemove={() => onRemoveApp(app.value)}
            />
        ))
    }

    const chips = [
        ...getSelectionChips(),
        ...appStatus.map((status) => (
            <Chip
                key={`app-status-${status}`}
                label="App Status"
                value={getAppStatusLabel(status)}
                onRemove={getRemoveValueHandler('appStatus', status)}
            />
        )),
        ...project.map((teamId) => (
            <Chip
                key={`project-${teamId}`}
                label="Project"
                value={projectNameMap[teamId] ?? teamId}
                onRemove={getRemoveValueHandler('project', teamId)}
            />
        )),
        ...labelSelectors.map((selector) => (
            <Chip
                key={`tags-${selector.id}`}
                label="Tags"
                value={getLabelSelectorChipValue(selector)}
                onRemove={getRemoveLabelSelectorHandler(selector.id)}
            />
        )),
    ]

    if (!chips.length) {
        return null
    }

    return (
        <div className="flexbox flex-wrap dc__gap-8 dc__align-items-center" data-testid="app-group-filter-chips">
            {chips}
            <button
                type="button"
                className="cta text fs-13-imp lh-20-imp h-20 p-0-imp"
                onClick={onClearAll}
                data-testid="app-group-clear-all-filters"
            >
                Clear All Filters
            </button>
        </div>
    )
}
