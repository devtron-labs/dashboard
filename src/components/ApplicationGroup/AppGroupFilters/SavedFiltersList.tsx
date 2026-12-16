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

import { MouseEvent } from 'react'

import {
    Button,
    ButtonStyleType,
    ButtonVariantType,
    ComponentSizeType,
    Icon,
    Tooltip,
} from '@devtron-labs/devtron-fe-common-lib'

import { GroupOptionType } from '../AppGroup.types'
import { SavedFiltersListProps } from './types'
import { getFilterCriteriaSummary } from './utils'

const getMatchLine = (
    group: GroupOptionType,
    envAppIdSet: Set<number>,
    matchingAppIdSet: Set<number> | null,
): { text: string; isWarning: boolean } | null => {
    const appIdsHere = (group.appIds ?? []).filter((appId) => envAppIdSet.has(appId))

    if (!appIdsHere.length) {
        return {
            text: group.filterCriteria ? 'Matches no apps right now' : 'None of its apps are in this environment',
            isWarning: true,
        }
    }

    if (!matchingAppIdSet) {
        return null
    }

    const matchCount = appIdsHere.filter((appId) => matchingAppIdSet.has(appId)).length
    return {
        text: matchCount ? `${matchCount} of its ${appIdsHere.length} apps match` : 'No match with these filters',
        isWarning: false,
    }
}

export const SavedFiltersList = ({
    groupFilterOptions,
    selectedGroupFilter,
    envAppIdSet,
    matchingAppIdSet,
    projectNameMap,
    onSelect,
    openCreateGroup,
    openDeleteGroup,
    canSaveCurrentFilter,
    closePopover,
    scrollableRef,
}: SavedFiltersListProps) => {
    const handleSelect = (group: GroupOptionType) => () => {
        closePopover()
        onSelect(selectedGroupFilter?.value === group.value ? null : group)
    }

    const handleEdit = (group: GroupOptionType) => (e: MouseEvent) => {
        closePopover()
        openCreateGroup(e, group.value, true)
    }

    const handleDelete = (group: GroupOptionType) => (e: MouseEvent) => {
        closePopover()
        openDeleteGroup(e, group.value)
    }

    const handleSaveCurrent = (e: MouseEvent) => {
        closePopover()
        openCreateGroup(e)
    }

    const renderRow = (group: GroupOptionType) => {
        const isSelected = selectedGroupFilter?.value === group.value
        const criteriaSummary = group.filterCriteria
            ? getFilterCriteriaSummary(group.filterCriteria, projectNameMap)
            : ''
        const matchLine = getMatchLine(group, envAppIdSet, matchingAppIdSet)

        return (
            <div
                key={group.value}
                className={`flex dc__content-space dc__gap-8 px-8 py-6 br-4 dc__visible-hover dc__visible-hover--parent ${isSelected ? 'bcb-50' : 'bg__hover'}`}
            >
                <button
                    type="button"
                    className="dc__transparent flexbox-col dc__align-start flex-grow-1 dc__overflow-hidden p-0 dc__align-left"
                    onClick={handleSelect(group)}
                    data-testid="saved-filter-row"
                    aria-pressed={isSelected}
                >
                    <Tooltip content={group.description} alwaysShowTippyOnHover={!!group.description} placement="left">
                        <span className={`fs-13 lh-20 dc__truncate mw-100 ${isSelected ? 'cb-5 fw-6' : 'cn-9'}`}>
                            {group.label}
                        </span>
                    </Tooltip>
                    {criteriaSummary && (
                        <span className="fs-12 lh-18 cn-7 dc__truncate mw-100" data-testid="saved-filter-criteria">
                            {criteriaSummary}
                        </span>
                    )}
                    {matchLine && (
                        <span className={`fs-12 lh-18 dc__truncate mw-100 ${matchLine.isWarning ? 'cy-7' : 'cn-7'}`}>
                            {matchLine.text}
                        </span>
                    )}
                </button>
                <div className="flex dc__gap-4 dc__no-shrink">
                    <div className="dc__visible-hover--child flex dc__gap-4">
                        <Button
                            dataTestId="saved-filter-edit"
                            icon={<Icon name="ic-pencil" color={null} />}
                            ariaLabel="Edit filter"
                            variant={ButtonVariantType.borderLess}
                            style={ButtonStyleType.neutral}
                            size={ComponentSizeType.xs}
                            onClick={handleEdit(group)}
                        />
                        <Button
                            dataTestId="saved-filter-delete"
                            icon={<Icon name="ic-delete" color={null} />}
                            ariaLabel="Delete filter"
                            variant={ButtonVariantType.borderLess}
                            style={ButtonStyleType.negativeGrey}
                            size={ComponentSizeType.xs}
                            onClick={handleDelete(group)}
                        />
                    </div>
                    {isSelected && <Icon name="ic-check" color="B500" />}
                </div>
            </div>
        )
    }

    return (
        <div className="flexbox-col">
            <span className="fs-12 fw-6 lh-20 cn-7 px-16 pt-8 pb-4">Saved filters</span>
            {/* The popover positions itself only once this scroll container is attached */}
            <div ref={scrollableRef} className="flexbox-col dc__overflow-auto mxh-350 px-8 pb-8">
                {groupFilterOptions.length ? (
                    groupFilterOptions.map(renderRow)
                ) : (
                    <div className="flexbox-col dc__align-items-center dc__gap-4 px-8 py-16 dc__align-center">
                        <span className="fs-13 fw-6 lh-20 cn-9">No saved filters</span>
                        <span className="fs-12 lh-18 cn-7">
                            Pick applications or apply filters, then save them as a filter.
                        </span>
                    </div>
                )}
            </div>
            {canSaveCurrentFilter && (
                <div className="dc__border-top px-16 py-8">
                    <Button
                        dataTestId="save-current-filter"
                        text="Save current as filter"
                        startIcon={<Icon name="ic-add" color={null} />}
                        variant={ButtonVariantType.text}
                        size={ComponentSizeType.small}
                        onClick={handleSaveCurrent}
                    />
                </div>
            )}
        </div>
    )
}
